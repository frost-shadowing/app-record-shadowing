import React from "react";
import { createRoot } from "react-dom/client";
import ShadowingApp from "./ShadowingApp.jsx";
import "./styles/shadowing.css";

createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <ShadowingApp />
  </React.StrictMode>
);
