
import { useState } from "react";
import { useAuth } from "../context/AuthContext.jsx";
import { getMyProfile } from "../services/authService.js";

function NoLibraryNotice() {
  const { updateUser } = useAuth();
  const [checking, setChecking] = useState(false);
  const [stillEmpty, setStillEmpty] = useState(false);

  async function handleCheck() {
    setChecking(true);
    setStillEmpty(false);

    try {
      const response = await getMyProfile();
      updateUser(response.data.data);

      if (!response.data.data.library_id) {
        setStillEmpty(true);
      }
    } catch {
      setStillEmpty(true);
    } finally {
      setChecking(false);
    }
  }

  return (
    <div className="empty-box big">
      <h3>You are not assigned to a library yet</h3>

      <p>
        A SuperAdmin must assign you to a library.
        When that is done, press the button below.
        You do not need to sign in again.
      </p>

      <button
        className="btn btn-primary"
        onClick={handleCheck}
        disabled={checking}
      >
        {checking ? "Checking..." : "Check again"}
      </button>

      {stillEmpty && (
        <p className="muted small">
          Still no library. Please try again later.
        </p>
      )}
    </div>
  );
}

export default NoLibraryNotice;
