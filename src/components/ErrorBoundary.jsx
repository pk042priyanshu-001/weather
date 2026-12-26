import { Component } from "react";
import { t } from "../lib/i18n.js";

export default class ErrorBoundary extends Component {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(error) {
    console.error(error);
  }
  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div className="panel notice" role="alert">
        <p>{t(this.props.message)}</p>
        <button onClick={() => window.location.reload()}>{t("Reload")}</button>
      </div>
    );
  }
}
