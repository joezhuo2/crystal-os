use crate::act::Media as Op;
use crate::canvas::Image;
use crate::sys::{pictures, worker};
use std::sync::mpsc::{channel, Sender};
use std::time::Instant;
use windows::core::Result;
use windows::Foundation::TypedEventHandler;
use windows::Media::Control::*;
use windows::Storage::Streams::{DataReader, IRandomAccessStreamReference};

#[derive(Clone, Debug)]
pub struct Playing {
  pub app: String,
  pub title: String,
  pub artist: String,
  pub playing: bool,
  pub at: f64,
  pub length: f64,
  pub taken: Instant,
  pub can_seek: bool,
  pub can_next: bool,
  pub can_back: bool,
}

impl Playing {
  pub fn now(&self) -> f64 {
    let run = if self.playing { self.taken.elapsed().as_secs_f64() } else { 0.0 };
    if self.length > 0.0 { (self.at + run).min(self.length) } else { self.at + run }
  }
}

pub enum Told {
  State(Option<Playing>),
  Cover(Option<Image>),
}

pub enum Ask {
  Refresh,
  Do(Op),
  Seek(f64),
}

type Session = GlobalSystemMediaTransportControlsSession;
type Manager = GlobalSystemMediaTransportControlsSessionManager;

fn bytes(r: &IRandomAccessStreamReference) -> Result<Vec<u8>> {
  let s = r.OpenReadAsync()?.join()?;
  let n = s.Size()?.min(12 << 20) as u32;
  let d = DataReader::CreateDataReader(&s)?;
  d.LoadAsync(n)?.join()?;
  let mut out = vec![0u8; n as usize];
  d.ReadBytes(&mut out)?;
  Ok(out)
}

fn read(s: &Session) -> Result<(Playing, Option<IRandomAccessStreamReference>)> {
  let p = s.TryGetMediaPropertiesAsync()?.join()?;
  let info = s.GetPlaybackInfo()?;
  let c = info.Controls()?;
  let t = s.GetTimelineProperties()?;
  let secs = |d: windows::Foundation::TimeSpan| d.Duration as f64 / 1e7;
  let playing = info.PlaybackStatus()? == GlobalSystemMediaTransportControlsSessionPlaybackStatus::Playing;
  let mut at = secs(t.Position()?);
  if playing {
    let now = std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).map(|d| d.as_secs_f64()).unwrap_or(0.0) + 11_644_473_600.0;
    let late = now - t.LastUpdatedTime()?.UniversalTime as f64 / 1e7;
    if (0.0..36_000.0).contains(&late) {
      at += late;
    }
  }
  Ok((
    Playing {
      app: s.SourceAppUserModelId()?.to_string(),
      title: p.Title()?.to_string(),
      artist: p.Artist()?.to_string(),
      playing,
      at,
      length: secs(t.EndTime()?),
      taken: Instant::now(),
      can_seek: c.IsPlaybackPositionEnabled().unwrap_or(false),
      can_next: c.IsNextEnabled().unwrap_or(false),
      can_back: c.IsPreviousEnabled().unwrap_or(false),
    },
    p.Thumbnail().ok(),
  ))
}

struct Watch {
  session: Session,
  tokens: [i64; 3],
}

impl Drop for Watch {
  fn drop(&mut self) {
    let _ = self.session.RemoveMediaPropertiesChanged(self.tokens[0]);
    let _ = self.session.RemovePlaybackInfoChanged(self.tokens[1]);
    let _ = self.session.RemoveTimelinePropertiesChanged(self.tokens[2]);
  }
}

fn follow(session: Session, tx: &Sender<Ask>) -> Result<Watch> {
  let (a, b, c) = (tx.clone(), tx.clone(), tx.clone());
  let tokens = [
    session.MediaPropertiesChanged(&TypedEventHandler::new(move |_, _| {
      let _ = a.send(Ask::Refresh);
      Ok(())
    }))?,
    session.PlaybackInfoChanged(&TypedEventHandler::new(move |_, _| {
      let _ = b.send(Ask::Refresh);
      Ok(())
    }))?,
    session.TimelinePropertiesChanged(&TypedEventHandler::new(move |_, _| {
      let _ = c.send(Ask::Refresh);
      Ok(())
    }))?,
  ];
  Ok(Watch { session, tokens })
}

pub fn start(tell: impl Fn(Told) + Send + 'static) -> Sender<Ask> {
  let (tx, rx) = channel::<Ask>();
  let back = tx.clone();
  worker("media", move || {
    let Ok(manager) = Manager::RequestAsync().and_then(|r| r.join()) else { return };
    let t = back.clone();
    let _ = manager.CurrentSessionChanged(&TypedEventHandler::new(move |_, _| {
      let _ = t.send(Ask::Refresh);
      Ok(())
    }));
    let mut watch: Option<Watch> = None;
    let mut cover_of = String::new();
    let _ = back.send(Ask::Refresh);
    while let Ok(mut ask) = rx.recv() {
      if matches!(ask, Ask::Refresh) {
        std::thread::sleep(std::time::Duration::from_millis(60));
        while let Ok(next) = rx.try_recv() {
          if !matches!(next, Ask::Refresh) {
            ask = next;
            break;
          }
        }
      }
      let current = manager.GetCurrentSession().ok();
      match (&ask, &current) {
        (Ask::Do(op), Some(s)) => {
          let _ = match op {
            Op::Toggle => s.TryTogglePlayPauseAsync(),
            Op::Next => s.TrySkipNextAsync(),
            Op::Back => s.TrySkipPreviousAsync(),
          }
          .and_then(|r| r.join());
        }
        (Ask::Seek(to), Some(s)) => {
          let _ = s.TryChangePlaybackPositionAsync((to * 1e7) as i64).and_then(|r| r.join());
        }
        _ => {}
      }
      let Some(s) = current else {
        watch = None;
        cover_of.clear();
        tell(Told::State(None));
        continue;
      };
      if watch.as_ref().is_none_or(|w| w.session != s) {
        watch = follow(s.clone(), &back).ok();
      }
      match read(&s) {
        Ok((p, picture)) if !p.title.is_empty() => {
          let key = format!("{}\n{}\n{}\n{}", p.app, p.title, p.artist, picture.is_some());
          tell(Told::State(Some(p)));
          if key != cover_of {
            cover_of = key;
            tell(Told::Cover(picture.and_then(|r| bytes(&r).ok()).and_then(|b| pictures::from_bytes(&b, 160).ok())));
          }
        }
        _ => tell(Told::State(None)),
      }
    }
    drop(watch);
  });
  tx
}
