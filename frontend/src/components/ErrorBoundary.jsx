import { Component } from "react";
import { AlertTriangle } from "lucide-react";

// If a page crashes while drawing, this shows a friendly message
// instead of a blank white screen. (React needs a class for this.)
class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error) {
    console.error("A page crashed:", error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="empty-box big">
          <AlertTriangle size={36} />
          <h3>Something went wrong on this page</h3>
          <p>Please reload the page. If the problem stays, tell the administrator.</p>
          <button className="btn btn-primary" onClick={() => window.location.reload()}>
            Reload page
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

export default ErrorBoundary;