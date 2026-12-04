const app = require("./app");
const cfg = require("./config");
app.listen(cfg.port, () => console.log(`BizLink API running on http://localhost:${cfg.port}`));
