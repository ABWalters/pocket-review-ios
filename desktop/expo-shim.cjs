// Expo and web-view modules that the demo screens import but never need here.
const stub = new Proxy(function () {}, {
  get: (_, key) => (key === "__esModule" ? false : key === "then" ? undefined : stub),
  apply: () => stub,
  construct: () => stub,
});
module.exports = stub;
