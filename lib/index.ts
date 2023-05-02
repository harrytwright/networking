import { Networking } from "./networking"
import { Closure } from "./utils/closure"
import { TCPServer, States, HTTPServer } from "./server";

module.exports = Object.assign(new Networking(), {
  TCPServer, HTTPServer, Networking, States, Closure
});

export default Object.assign(new Networking(), {
  TCPServer, HTTPServer, Networking, States, Closure
});
