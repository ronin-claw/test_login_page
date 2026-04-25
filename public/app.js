const loginForm = document.getElementById("login-form");
const helloPanel = document.getElementById("hello-panel");
const submitButton = document.getElementById("submit-button");
const logoutButton = document.getElementById("logout-button");
const helloTitle = document.getElementById("hello-title");
const message = document.getElementById("message");
const userIdInput = document.getElementById("userId");

function setView(userId) {
  const isLoggedIn = Boolean(userId);
  loginForm.classList.toggle("hidden", isLoggedIn);
  helloPanel.classList.toggle("hidden", !isLoggedIn);
  message.textContent = "";

  if (isLoggedIn) {
    helloTitle.textContent = `Hello, ${userId}!`;
  } else {
    loginForm.reset();
    userIdInput.focus();
  }
}

async function loadSession() {
  try {
    const response = await fetch("/api/session");

    if (!response.ok) {
      setView(null);
      return;
    }

    const data = await response.json();
    setView(data.userId);
  } catch (error) {
    setView(null);
  }
}

loginForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  message.textContent = "";
  submitButton.disabled = true;

  const formData = new FormData(loginForm);
  const payload = {
    userId: String(formData.get("userId") || "").trim(),
    password: String(formData.get("password") || "")
  };

  try {
    const response = await fetch("/api/login", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify(payload)
    });

    const data = await response.json();

    if (!response.ok) {
      message.textContent = data.message || "Login failed.";
      return;
    }

    setView(data.userId);
  } catch (error) {
    message.textContent = "Unable to reach the server.";
  } finally {
    submitButton.disabled = false;
  }
});

logoutButton.addEventListener("click", async () => {
  logoutButton.disabled = true;

  try {
    await fetch("/api/logout", { method: "POST" });
  } finally {
    logoutButton.disabled = false;
    setView(null);
  }
});

loadSession();
