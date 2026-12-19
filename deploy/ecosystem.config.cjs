module.exports = {
  apps: [{
    name: "batops-api",
    cwd: "/srv/batops/current",
    script: "apps/api/src/server.js",
    node_args: "--env-file=/etc/batops/api.env",
    instances: 1,
    exec_mode: "fork",
    restart_delay: 2000,
    kill_timeout: 5000,
    max_memory_restart: "400M",
    out_file: "/dev/stdout",
    error_file: "/dev/stderr",
  }],
};
