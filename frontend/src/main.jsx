// src/main.jsx
import React from "react";
import ReactDOM from "react-dom/client";
import App from "./components/App"; // ✅ Correct relative path
import "./styles/App.css";          // If you use this file

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
