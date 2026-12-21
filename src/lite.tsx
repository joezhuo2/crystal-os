import "./lib/legacy";
import { createRoot } from "react-dom/client";
import "@fontsource-variable/inter";
import "./lite.css";
import { installGlobalErrorHandlers } from "./lib/diagnostics";

installGlobalErrorHandlers();

const root = createRoot(document.getElementById("root")!);

// The windows on this page: the command box (src-tauri/src/command_box.rs) and the dynamic island (src-tauri/src/island/window.rs).
if ((window as { __CRYSTAL_COMMAND_BOX__?: boolean }).__CRYSTAL_COMMAND_BOX__) {
  import("./components/CommandBox").then(({ default: CommandBox }) => root.render(<CommandBox />));
} else {
  void Promise.all([
    import("./modules/island/IslandApp"),
    import("./lib/themeSettings"),
    import("./lib/navSettings"),
    import("./lib/installedModules"),
    import("./lib/smoothScrollAll"),
    import("./lib/perfSettings"),
  ]).then(([{ IslandApp }, { themeSettings }, { navSettings }, { installedModules }, { installSmoothScroll }, { perfSettings }]) => {
    const style = document.createElement("style");
    style.textContent = "html,body,#root{background:transparent!important;overflow:hidden}";
    document.head.appendChild(style);
    document.documentElement.classList.add("island-window");
    const applyTheme = () => {
      themeSettings._reset();
      navSettings._reset();
      installedModules._reset();
      perfSettings._reset();
      document.documentElement.dataset.theme = themeSettings.getState().theme;
    };
    applyTheme();
    window.addEventListener("storage", applyTheme);
    installSmoothScroll();
    root.render(<IslandApp />);
  });
}
