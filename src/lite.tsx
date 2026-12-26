import "./lib/legacy";
import { createRoot } from "react-dom/client";
import "@fontsource-variable/inter";
import "./lite.css";
import CommandBox from "./components/CommandBox";
import { installGlobalErrorHandlers } from "./lib/diagnostics";

installGlobalErrorHandlers();

createRoot(document.getElementById("root")!).render(<CommandBox />);
