use serde::{Deserialize, Serialize};
use serde_json::Value;
use tauri::{AppHandle, Runtime};
use std::{
  collections::HashMap,
  sync::{Mutex, OnceLock},
  time::{Duration, Instant},
};

const CHART_URL: &str = "https://query1.finance.yahoo.com/v8/finance/chart";
const USER_AGENT: &str = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Safari/537.36";
const CACHE_TTL: Duration = Duration::from_secs(60);
const MAX_POINTS: usize = 120;

#[derive(Debug, Clone, Default, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Quote {
  pub symbol: String,
  pub range: String,
  pub price: f64,
  pub change_pct: f64,
  pub currency: Option<String>,
  pub points: Vec<f64>,
}

type Cache = Mutex<HashMap<(String, String), (Instant, Quote)>>;

fn cache() -> &'static Cache {
  static CACHE: OnceLock<Cache> = OnceLock::new();
  CACHE.get_or_init(Default::default)
}

fn yahoo_range(range: &str) -> Result<(&'static str, &'static str), String> {
  Ok(match range {
    "1d" => ("1d", "5m"),
    "5d" => ("5d", "30m"),
    "1m" => ("1mo", "1d"),
    "ytd" => ("ytd", "1d"),
    "1y" => ("1y", "1d"),
    "all" => ("max", "1mo"),
    _ => return Err("Unsupported range".into()),
  })
}

fn valid_symbol(symbol: &str) -> Result<String, String> {
  let ok = (1..=12).contains(&symbol.len()) && symbol.chars().all(|c| c.is_ascii_alphanumeric() || matches!(c, '.' | '^' | '=' | '-'));
  if ok {
    Ok(symbol.to_ascii_uppercase())
  } else {
    Err("Invalid symbol".into())
  }
}

fn downsample(values: Vec<f64>, max: usize) -> Vec<f64> {
  let n = values.len();
  if n <= max || max < 2 {
    return values;
  }
  (0..max).map(|i| values[i * (n - 1) / (max - 1)]).collect()
}

fn parse(body: &str, symbol: &str, range: &str) -> Result<Quote, String> {
  let v: Value = serde_json::from_str(body).map_err(|_| "Unreadable response".to_string())?;
  if let Some(desc) = v["chart"]["error"]["description"].as_str() {
    return Err(desc.chars().take(80).collect());
  }
  let r = &v["chart"]["result"][0];
  let meta = &r["meta"];
  let price = meta["regularMarketPrice"].as_f64().filter(|p| p.is_finite()).ok_or("No price available")?;
  let closes: Vec<f64> = r["indicators"]["quote"][0]["close"]
    .as_array()
    .map(|a| a.iter().filter_map(Value::as_f64).filter(|c| c.is_finite()).collect())
    .unwrap_or_default();
  let base = if range == "1d" {
    meta["chartPreviousClose"].as_f64().or_else(|| meta["previousClose"].as_f64())
  } else {
    closes.first().copied()
  };
  let change_pct = base.filter(|b| *b != 0.0).map(|b| (price - b) / b * 100.0).unwrap_or(0.0);
  Ok(Quote {
    symbol: symbol.into(),
    range: range.into(),
    price,
    change_pct,
    currency: meta["currency"].as_str().map(str::to_string),
    points: downsample(closes, MAX_POINTS),
  })
}

fn fetch(symbol: &str, range: &str) -> Result<Quote, String> {
  let (yrange, interval) = yahoo_range(range)?;
  let agent: ureq::Agent = ureq::Agent::config_builder().timeout_global(Some(Duration::from_secs(8))).build().into();
  let mut response = agent
    .get(format!("{CHART_URL}/{symbol}"))
    .header("User-Agent", USER_AGENT)
    .query("range", yrange)
    .query("interval", interval)
    .call()
    .map_err(|e| match e {
      ureq::Error::StatusCode(404) => "Unknown symbol".to_string(),
      ureq::Error::StatusCode(429) => "Rate limited".to_string(),
      ureq::Error::StatusCode(code) => format!("Quote service returned {code}"),
      _ => "Quote service unreachable".to_string(),
    })?;
  let body = response.body_mut().read_to_string().map_err(|_| "Quote service unreachable".to_string())?;
  parse(&body, symbol, range)
}

#[tauri::command]
pub async fn stock_quote(symbol: String, range: String) -> Result<Quote, String> {
  let symbol = valid_symbol(&symbol)?;
  yahoo_range(&range)?;
  let key = (symbol.clone(), range.clone());
  if let Some((at, quote)) = cache().lock().ok().and_then(|c| c.get(&key).cloned()) {
    if at.elapsed() < CACHE_TTL {
      return Ok(quote);
    }
  }
  let quote = tauri::async_runtime::spawn_blocking(move || fetch(&symbol, &range))
    .await
    .map_err(|_| "Quote request failed".to_string())??;
  if let Ok(mut c) = cache().lock() {
    c.retain(|_, (at, _)| at.elapsed() < CACHE_TTL);
    c.insert(key, (Instant::now(), quote.clone()));
  }
  Ok(quote)
}

const STOCKS_KEY: &str = "islandStocks";
const MAX_TICKERS: usize = 100;

#[derive(Debug, Clone, Default, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Stocks {
  pub tickers: Vec<String>,
  pub pinned_ticker: Option<String>,
  pub quote_range: Option<String>,
}

fn clean_stocks(stocks: Stocks) -> Result<Stocks, String> {
  if stocks.tickers.len() > MAX_TICKERS {
    return Err(format!("At most {MAX_TICKERS} tickers"));
  }
  let tickers = stocks.tickers.iter().map(|t| valid_symbol(t)).collect::<Result<Vec<_>, _>>()?;
  let pinned_ticker = stocks.pinned_ticker.as_deref().map(valid_symbol).transpose()?;
  if let Some(range) = &stocks.quote_range {
    yahoo_range(range)?;
  }
  Ok(Stocks { tickers, pinned_ticker, quote_range: stocks.quote_range })
}

pub fn saved<R: Runtime>(app: &AppHandle<R>) -> Stocks {
  crate::settings::get(app, STOCKS_KEY).and_then(|v| serde_json::from_value(v).ok()).unwrap_or_default()
}

#[tauri::command]
pub async fn stocks_get<R: Runtime>(app: AppHandle<R>) -> Stocks {
  saved(&app)
}

#[tauri::command]
pub async fn stocks_set<R: Runtime>(app: AppHandle<R>, stocks: Stocks) -> Result<(), String> {
  let stocks = clean_stocks(stocks)?;
  let value = serde_json::to_value(stocks).map_err(|e| e.to_string())?;
  crate::settings::set(&app, STOCKS_KEY, value.clone())?;
  super::link::share("stocks", value);
  Ok(())
}

#[cfg(test)]
mod tests {
  use super::*;

  const FIXTURE: &str = r#"{"chart":{"result":[{"meta":{"currency":"USD","symbol":"AAPL","regularMarketPrice":110.0,"chartPreviousClose":100.0},
    "indicators":{"quote":[{"close":[102.0,null,105.0,108.0,null,110.0]}]}}],"error":null}}"#;

  #[test]
  fn parses_price_currency_and_drops_null_closes() {
    let q = parse(FIXTURE, "AAPL", "5d").unwrap();
    assert_eq!((q.price, q.currency.as_deref(), q.range.as_str()), (110.0, Some("USD"), "5d"));
    assert_eq!(q.points, [102.0, 105.0, 108.0, 110.0]);
  }

  #[test]
  fn change_is_against_previous_close_for_1d_and_first_close_otherwise() {
    assert!((parse(FIXTURE, "AAPL", "1d").unwrap().change_pct - 10.0).abs() < 1e-9);
    assert!((parse(FIXTURE, "AAPL", "1y").unwrap().change_pct - (8.0 / 102.0 * 100.0)).abs() < 1e-9);
  }

  #[test]
  fn errors_and_missing_price_are_reported() {
    let body = r#"{"chart":{"result":null,"error":{"code":"Not Found","description":"No data found, symbol may be delisted"}}}"#;
    assert!(parse(body, "X", "1d").unwrap_err().contains("No data found"));
    assert!(parse(r#"{"chart":{"result":[{"meta":{}}]}}"#, "X", "1d").is_err());
    assert!(parse("nope", "X", "1d").is_err());
  }

  #[test]
  fn downsample_caps_length_and_keeps_ends() {
    let values: Vec<f64> = (0..1000).map(f64::from).collect();
    let out = downsample(values, MAX_POINTS);
    assert_eq!(out.len(), MAX_POINTS);
    assert_eq!((out[0], out[MAX_POINTS - 1]), (0.0, 999.0));
    assert_eq!(downsample(vec![1.0, 2.0], MAX_POINTS), [1.0, 2.0]);
  }

  #[test]
  fn symbol_validation() {
    assert_eq!(valid_symbol("aapl").unwrap(), "AAPL");
    for ok in ["^GSPC", "BTC-USD", "EURUSD=X", "BRK.B", "A"] {
      assert!(valid_symbol(ok).is_ok(), "{ok}");
    }
    for bad in ["", "ABCDEFGHIJKLM", "A/B", "A B", "A?x=1", "é", "A\n"] {
      assert!(valid_symbol(bad).is_err(), "{bad}");
    }
  }

  #[test]
  fn range_mapping() {
    assert_eq!(yahoo_range("1m").unwrap(), ("1mo", "1d"));
    assert_eq!(yahoo_range("all").unwrap(), ("max", "1mo"));
    assert_eq!(yahoo_range("1d").unwrap(), ("1d", "5m"));
    assert!(yahoo_range("1mo").is_err());
    assert!(yahoo_range("").is_err());
  }

  #[test]
  fn saved_stocks_are_validated() {
    let ok = Stocks { tickers: vec!["aapl".into()], pinned_ticker: Some("msft".into()), quote_range: Some("5d".into()) };
    let cleaned = clean_stocks(ok).unwrap();
    assert_eq!((cleaned.tickers, cleaned.pinned_ticker.as_deref()), (vec!["AAPL".to_string()], Some("MSFT")));
    assert!(clean_stocks(Stocks { tickers: vec!["A/B".into()], ..Default::default() }).is_err());
    assert!(clean_stocks(Stocks { quote_range: Some("9y".into()), ..Default::default() }).is_err());
    assert!(clean_stocks(Stocks { tickers: vec!["A".into(); MAX_TICKERS + 1], ..Default::default() }).is_err());
  }
}
