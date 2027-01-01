// argument="ssids=Home,Home5G&groups=Manual,Media"
// List the profile's select groups explicitly. Loon returns group names without types.
(async () => {
  const stateKey = "home_wifi_direct_state";
  const savedKey = "home_wifi_direct_saved";
  const excluded = new Set(["广告拦截", "cleorx", "一分", "TAG"]);
  const pending = state => state === "entering" || state === "home";
  const readConfig = () => JSON.parse($config.getConfig());
  const write = (value, key) => {
    if (!$persistentStore.write(value, key)) throw new Error("Storage write failed");
  };
  const members = group => new Promise((resolve, reject) => {
    $config.getSubPolicies(group, text => {
      try {
        resolve(JSON.parse(text || "[]"));
      } catch (error) {
        reject(error);
      }
    });
  });
  let stage = "arguments";
  try {
    const argument = typeof $argument === "string" ? $argument.trim().replace(/^"(.*)"$/, "$1") : "";
    const args = Object.fromEntries(argument.split("&").map(part => part.split("=")));
    const list = key => [...new Set((args[key] || "").split(",").map(item => decodeURIComponent(item.trim())).filter(Boolean))];
    const ssids = list("ssids");
    const groups = list("groups").filter(group => !excluded.has(group));
    if (!ssids.length || !groups.length) throw new Error("Missing SSIDs or select groups");

    stage = "config";
    const config = readConfig();
    if (typeof config.ssid !== "string") throw new Error("Missing SSID");
    const home = ssids.includes(config.ssid);
    const state = $persistentStore.read(stateKey);
    if (!home && !pending(state)) {
      console.log("[home-wifi-direct] away, nothing to restore");
      return;
    }

    let choices;
    if (home) {
      stage = "rule mode";
      if (config.running_model !== 1 && !$config.setRunningModel(1)) throw new Error("Could not set Rule mode");
      if (!pending(state)) {
        stage = "save selections";
        const candidates = new Map();
        for (const group of groups) {
          if (!config.all_policy_groups.includes(group)) throw new Error("Unknown select group");
          const options = await members(group);
          if (!options.some(option => option.name === "DIRECT")) throw new Error("DIRECT is unavailable");
          candidates.set(group, options[0]?.name);
        }
        const current = readConfig();
        if (!ssids.includes(current.ssid)) return;
        if (!pending($persistentStore.read(stateKey))) {
          const saved = Object.fromEntries(groups.map(group => [group, current.policy_select[group] || candidates.get(group)]));
          if (!Object.values(saved).every(policy => typeof policy === "string" && policy)) throw new Error("Missing original selection");
          write(JSON.stringify(saved), savedKey);
          write("entering", stateKey);
        }
      }
      choices = groups.map(group => [group, "DIRECT"]);
    } else {
      stage = "read saved selections";
      const saved = JSON.parse($persistentStore.read(savedKey) || "null");
      if (!saved || !Object.keys(saved).length) throw new Error("Missing saved selections");
      choices = Object.entries(saved).filter(([group]) => !excluded.has(group));
    }

    stage = home ? "select DIRECT" : "restore selections";
    let failed = 0;
    for (const [group, policy] of choices) {
      if ($config.getSelectedPolicy(group) !== policy && !$config.setSelectPolicy(group, policy)) failed++;
    }
    if (failed) {
      console.log("[home-wifi-direct] " + stage + " failures=" + failed);
      return;
    }
    stage = "save state";
    const next = home ? "home" : "away";
    if ($persistentStore.read(stateKey) !== next) write(next, stateKey);
    console.log("[home-wifi-direct] " + next + " groups=" + choices.length);
  } catch (error) {
    console.log("[home-wifi-direct] " + stage + " failed (" + error.name + ")");
  } finally {
    $done();
  }
})();
