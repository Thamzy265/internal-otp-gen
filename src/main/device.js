const os = require('os');

function pickIpv4Addresses(interfaces) {
  const ips = [];
  for (const name of Object.keys(interfaces)) {
    for (const addr of interfaces[name] || []) {
      if (addr.family === 'IPv4' && !addr.internal) {
        ips.push(addr.address);
      }
    }
  }
  return ips;
}

function collect() {
  const osUsername = os.userInfo().username;
  const hostname = os.hostname();
  const localIps = pickIpv4Addresses(os.networkInterfaces());

  return {
    osUsername,
    hostname,
    localIp: localIps[0] ?? null,
    localIps,
  };
}

module.exports = { collect, pickIpv4Addresses };
