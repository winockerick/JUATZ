import { BlockList, isIP } from "node:net";

const inside = new BlockList();
for (const [net, bits] of [["0.0.0.0", 8], ["10.0.0.0", 8], ["100.64.0.0", 10], ["127.0.0.0", 8], ["169.254.0.0", 16], ["172.16.0.0", 12], ["192.168.0.0", 16]]) inside.addSubnet(net, bits, "ipv4");
for (const [net, bits] of [["::", 127], ["fc00::", 7], ["fe80::", 10]]) inside.addSubnet(net, bits, "ipv6");

/**
 * The visitor's internet address, or null when it cannot be known.
 * Visitors can send any header they like, so headers are ignored unless
 * CLIENT_IP_HEADER names the one that the hosting company always overwrites.
 * A private address is a proxy, not a visitor.
 */
export function visitorIp(req, header) {
  const raw = header ? req.headers[header.toLowerCase()] : req.socket.remoteAddress;
  const ip = String(raw ?? "").trim().replace(/^::ffff:(?=\d+\.)/i, "");
  const kind = ip.includes("%") ? 0 : isIP(ip);
  return kind && !inside.check(ip, `ipv${kind}`) ? ip : null;
}
