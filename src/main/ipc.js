const { ipcMain } = require("electron");
const api = require("./api.js");
const store = require("./store.js");
const device = require("./device.js");
const session = require("./session.js");

function register() {
  ipcMain.handle("getInitialState", () => resolveState());

  ipcMain.handle("login", async (_evt, { username, password }) => {
    if (typeof username !== "string" || typeof password !== "string") {
      throw new Error("username and password required");
    }
    const res = await api.post("/auth/login", { body: { username, password } });
    if (!res || res.success !== true || typeof res.token !== "string") {
      throw new Error("Malformed login response");
    }
    store.setAuthToken(res.token);
    session.recordLogin();
    return resolveState();
  });

  ipcMain.handle("setUser", async () => {
    const token = store.getAuthToken();
    if (!token) throw new Error("Not logged in");

    const info = device.collect();
    const res = await api.post("/device/set-user", {
      token,
      body: {
        osUsername: info.osUsername,
        hostname: info.hostname,
        localIp: info.localIp,
        loginUser: info.osUsername,
      },
    });
    if (!res || res.success !== true || typeof res.deviceId !== "string") {
      throw new Error("Malformed set-user response");
    }
    store.setDeviceId(res.deviceId);
    store.setRegistered(true);
    return resolveState();
  });

  ipcMain.handle("requestOtp", async () => {
    const token = store.getAuthToken();
    const deviceId = store.getDeviceId();
    if (!token || !deviceId) throw new Error("Not registered");

    let res;
    try {
      res = await api.post("/otp/request", { token, body: { deviceId } });
    } catch (err) {
      if (err && err.status === 401) {
        store.clearAuth();
        throw new Error("AUTH_EXPIRED");
      }
      throw err;
    }
    if (!res || res.success !== true || typeof res.otp !== "string") {
      throw new Error("Malformed OTP response");
    }
    return {
      otp: res.otp,
      expiresIn: typeof res.expiresIn === "number" ? res.expiresIn : undefined,
      expiresAt: typeof res.expiresAt === "string" ? res.expiresAt : undefined,
    };
  });

  ipcMain.handle("logout", () => {
    store.clearAuth();
    return resolveState();
  });

  ipcMain.handle("deviceInfoPreview", () => device.collect());
}

function resolveState() {
  const token = store.getAuthToken();
  const registered = store.isRegistered();
  const deviceId = store.getDeviceId();

  if (!token) return { screen: "NOT_LOGGED_IN" };
  if (!registered || !deviceId) return { screen: "LOGGED_IN_NOT_REGISTERED" };
  return { screen: "REGISTERED" };
}

module.exports = { register, resolveState };
