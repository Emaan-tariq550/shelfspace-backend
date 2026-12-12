import { Link } from "react-router-dom";

function NotFound() {
  return (
    <div className="not-found">
      <h1>Page not found</h1>
      <p>The page you are looking for does not exist yet.</p>
      <Link to="/" className="btn btn-primary btn-pill">Back to Home</Link>
    </div>
  );
}

export default NotFound;