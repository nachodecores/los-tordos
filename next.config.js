const { networkInterfaces } = require("node:os");

// Permite probar dentro de las redes privadas locales, incluso si DHCP cambia la IP.
const localHosts = Object.values(networkInterfaces()).flat().filter(address => {
  if (!address || address.internal || address.family !== "IPv4") return false;
  return /^10\./.test(address.address) || /^192\.168\./.test(address.address) || /^172\.(1[6-9]|2\d|3[01])\./.test(address.address);
}).map(address => address.address);

/** @type {import('next').NextConfig} */
const nextConfig = { allowedDevOrigins: [...new Set(localHosts.flatMap(host => [host, host.split(".").slice(0, 3).join(".") + ".*"]))] };

module.exports = nextConfig
