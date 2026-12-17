(() => {
  "use strict";

  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));

  /* ---------------------------------------------------------------
   * Hero: a living "cluster mesh". Hexagons are nodes with pods
   * orbiting them; violet cores are model/inference nodes. Packets
   * flow along edges (cyan = service traffic, violet = AI tokens).
   * ------------------------------------------------------------- */
  function mesh() {
    const canvas = $("#mesh");
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    const C = {
      cyan: "56,217,245",
      blue: "79,124,255",
      violet: "167,123,255",
      green: "62,230,155",
    };
    let W,
      H,
      dpr,
      nodes = [],
      edges = [],
      packets = [],
      raf,
      t = 0;
    const mouse = { x: -9999, y: -9999 };

    function build() {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = canvas.clientWidth;
      H = canvas.clientHeight;
      canvas.width = W * dpr;
      canvas.height = H * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const area = W * H;
      const count = Math.max(14, Math.min(46, Math.round(area / 30000)));
      nodes = [];
      for (let i = 0; i < count; i++) {
        // bias nodes toward the right so the copy on the left stays readable
        const bias =
          Math.random() < 0.7 ? 0.35 + Math.random() * 0.65 : Math.random();
        const ai = Math.random() < 0.28;
        nodes.push({
          x: bias * W,
          y: 60 + Math.random() * (H - 120),
          vx: (Math.random() - 0.5) * 0.12,
          vy: (Math.random() - 0.5) * 0.12,
          r: ai ? 7 + Math.random() * 4 : 12 + Math.random() * 10,
          ai,
          pods: ai ? 0 : 2 + Math.floor(Math.random() * 4),
          phase: Math.random() * Math.PI * 2,
          spin:
            (Math.random() < 0.5 ? -1 : 1) * (0.004 + Math.random() * 0.006),
        });
      }
      linkEdges();
      packets = [];
    }

    function linkEdges() {
      edges = [];
      const max = Math.min(260, Math.max(W, H) * 0.22);
      for (let i = 0; i < nodes.length; i++) {
        const near = [];
        for (let j = 0; j < nodes.length; j++) {
          if (i === j) continue;
          const d = Math.hypot(
            nodes[i].x - nodes[j].x,
            nodes[i].y - nodes[j].y,
          );
          if (d < max) near.push([d, j]);
        }
        near
          .sort((a, b) => a[0] - b[0])
          .slice(0, 3)
          .forEach(([, j]) => {
            if (i < j || !edges.some((e) => e.a === j && e.b === i))
              edges.push({ a: i, b: j });
          });
      }
    }

    function hex(x, y, r, rot) {
      ctx.beginPath();
      for (let k = 0; k < 6; k++) {
        const a = rot + (Math.PI / 3) * k;
        const px = x + r * Math.cos(a),
          py = y + r * Math.sin(a);
        k ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
      }
      ctx.closePath();
    }

    function spawn() {
      if (!edges.length) return;
      const e = edges[(Math.random() * edges.length) | 0];
      const n = nodes[e.a],
        m = nodes[e.b];
      const ai = n.ai || m.ai;
      packets.push({
        e,
        p: 0,
        s: 0.004 + Math.random() * 0.01,
        dir: Math.random() < 0.5,
        ai,
      });
    }

    function frame() {
      t++;
      ctx.clearRect(0, 0, W, H);

      // drift
      for (const n of nodes) {
        n.x += n.vx;
        n.y += n.vy;
        if (n.x < 20 || n.x > W - 20) n.vx *= -1;
        if (n.y < 40 || n.y > H - 40) n.vy *= -1;
        n.phase += n.spin;
      }
      if (t % 240 === 0) linkEdges();

      // edges
      for (const e of edges) {
        const a = nodes[e.a],
          b = nodes[e.b];
        const mx = (a.x + b.x) / 2,
          my = (a.y + b.y) / 2;
        const md = Math.hypot(mx - mouse.x, my - mouse.y);
        const boost = md < 220 ? (1 - md / 220) * 0.35 : 0;
        const col = a.ai && b.ai ? C.violet : C.blue;
        ctx.strokeStyle = `rgba(${col},${0.12 + boost})`;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      }

      // packets
      if (packets.length < nodes.length * 1.4 && Math.random() < 0.35) spawn();
      packets = packets.filter((pk) => {
        pk.p += pk.s;
        if (pk.p >= 1) return false;
        const a = nodes[pk.e.a],
          b = nodes[pk.e.b];
        const p = pk.dir ? pk.p : 1 - pk.p;
        const x = a.x + (b.x - a.x) * p,
          y = a.y + (b.y - a.y) * p;
        const col = pk.ai ? C.violet : C.cyan;
        const g = ctx.createRadialGradient(x, y, 0, x, y, 7);
        g.addColorStop(0, `rgba(${col},.95)`);
        g.addColorStop(1, `rgba(${col},0)`);
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(x, y, 7, 0, Math.PI * 2);
        ctx.fill();
        return true;
      });

      // nodes
      for (const n of nodes) {
        const md = Math.hypot(n.x - mouse.x, n.y - mouse.y);
        const hover = md < 160 ? 1 - md / 160 : 0;
        if (n.ai) {
          const pulse = 0.5 + 0.5 * Math.sin(t * 0.04 + n.phase * 8);
          const R = n.r * (2.6 + pulse * 0.8);
          const g = ctx.createRadialGradient(n.x, n.y, 0, n.x, n.y, R);
          g.addColorStop(0, `rgba(${C.violet},${0.35 + hover * 0.3})`);
          g.addColorStop(1, `rgba(${C.violet},0)`);
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(n.x, n.y, R, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = `rgba(${C.violet},.9)`;
          ctx.beginPath();
          ctx.arc(n.x, n.y, n.r * 0.55, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = `rgba(${C.violet},${0.45 + hover * 0.4})`;
          ctx.beginPath();
          ctx.arc(n.x, n.y, n.r, 0, Math.PI * 2);
          ctx.stroke();
        } else {
          hex(n.x, n.y, n.r, n.phase * 0.3);
          ctx.fillStyle = `rgba(12,16,25,.9)`;
          ctx.fill();
          ctx.strokeStyle = `rgba(${C.cyan},${0.35 + hover * 0.55})`;
          ctx.lineWidth = 1.3;
          ctx.stroke();
          // pods orbiting the node
          for (let k = 0; k < n.pods; k++) {
            const a = n.phase + (Math.PI * 2 * k) / n.pods;
            const ox = n.x + Math.cos(a) * (n.r + 7),
              oy = n.y + Math.sin(a) * (n.r + 7);
            ctx.fillStyle =
              k === 0 ? `rgba(${C.green},.9)` : `rgba(${C.cyan},.75)`;
            ctx.beginPath();
            ctx.arc(ox, oy, 2.2, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.fillStyle = `rgba(${C.cyan},${0.5 + hover * 0.5})`;
          ctx.beginPath();
          ctx.arc(n.x, n.y, 2.5, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      if (!reduced) raf = requestAnimationFrame(frame);
    }

    let rt;
    window.addEventListener("resize", () => {
      clearTimeout(rt);
      rt = setTimeout(() => {
        build();
        if (reduced) frame();
      }, 150);
    });
    canvas.parentElement.addEventListener("pointermove", (e) => {
      const r = canvas.getBoundingClientRect();
      mouse.x = e.clientX - r.left;
      mouse.y = e.clientY - r.top;
    });
    canvas.parentElement.addEventListener("pointerleave", () => {
      mouse.x = mouse.y = -9999;
    });

    // pause when the hero is off screen
    new IntersectionObserver(([en]) => {
      if (reduced) return;
      if (en.isIntersecting) {
        cancelAnimationFrame(raf);
        raf = requestAnimationFrame(frame);
      } else cancelAnimationFrame(raf);
    }).observe(canvas);

    build();
    if (reduced) {
      for (let i = 0; i < 60; i++) spawn();
      packets.forEach((p) => (p.p = Math.random()));
      frame();
    }
  }

  /* ---------------------------------------------------------------
   * Terminal: kubectl describes Jibin.
   * ------------------------------------------------------------- */
  function terminal() {
    const el = $("#term");
    if (!el) return;
    const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");
    const script = [
      { cmd: "kubectl get engineer jibin -o yaml" },
      {
        out: [
          ["k", "apiVersion: "],
          ["v", "platform.postman/v1"],
          "\n",
          ["k", "kind: "],
          ["v", "PlatformEngineer"],
          "\n",
          ["k", "metadata:"],
          "\n",
          ["k", "  name: "],
          ["v", "jibin-mathews"],
          "\n",
          ["k", "  labels: "],
          ["s", "{ scope: staff, region: blr }"],
          "\n",
          ["k", "spec:"],
          "\n",
          ["k", "  replicas: "],
          ["v", "1"],
          ["s", "  # but builds for hundreds"],
          "\n",
          ["k", "  domains:"],
          "\n",
          "    - ",
          ["v", "kubernetes-platforms"],
          "\n",
          "    - ",
          ["v", "multi-cloud (aws, azure, gcp)"],
          "\n",
          "    - ",
          ["v", "ai-infrastructure"],
          "\n",
          "    - ",
          ["v", "secrets-and-security"],
          "\n",
          ["k", "  tooling: "],
          ["s", "[eks, argocd, terraform, crossplane, go]"],
          "\n",
          ["k", "status:"],
          "\n",
          ["k", "  phase: "],
          ["o", "Running"],
          "\n",
          ["k", "  conditions: "],
          ["o", "[Ready, ShippingPavedRoads]"],
          "\n",
        ],
      },
      { cmd: "kubectl top engineer jibin" },
      {
        out: [
          ["s", "NAME    CLUSTERS  CLOUDS  RFCs  DOCS"],
          "\n",
          "jibin   ~30       3       ",
          ["v", "2"],
          "     ~60",
          "\n",
        ],
      },
    ];

    let html = "";
    const render = (extra) => {
      el.innerHTML = html + (extra || "");
    };
    const seg = (s) =>
      typeof s === "string"
        ? esc(s)
        : `<span class="${s[0]}">${esc(s[1])}</span>`;

    if (reduced) {
      script.forEach((st) => {
        html += st.cmd
          ? `<span class="p">❯ </span><span class="c">${esc(st.cmd)}</span>\n`
          : st.out.map(seg).join("") + "\n";
      });
      return render();
    }

    let i = 0;
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    (async function run() {
      await sleep(600);
      for (const st of script) {
        if (st.cmd) {
          const pre = '<span class="p">❯ </span>';
          for (let c = 1; c <= st.cmd.length; c++) {
            render(`${pre}<span class="c">${esc(st.cmd.slice(0, c))}</span>`);
            await sleep(28 + Math.random() * 45);
          }
          html += `${pre}<span class="c">${esc(st.cmd)}</span>\n`;
          render();
          await sleep(380);
        } else {
          // print output line by line
          let line = "";
          for (const s of st.out) {
            line += seg(s);
            if (s === "\n") {
              html += line;
              line = "";
              render();
              await sleep(45);
            }
          }
          html += line + "\n";
          render();
          await sleep(500);
        }
        i++;
      }
    })();
  }

  /* ---------------------------------------------------------------
   * Platform layer explorer
   * ------------------------------------------------------------- */
  function explorer() {
    const layers = [
      {
        name: "Shared Terraform modules",
        sub: "one source of truth",
        flow: "L0",
        desc: "Reusable modules for AWS, Azure and GCP, used by every environment. A fix made here reaches all of them.",
        built: [
          "30+ Azure & GCP modules for private-cloud deployments",
          "Kafka (MSK) alarm module routed to incident tooling",
          "Transit Gateway connecting every VPC",
          "Private-link & VPN between Azure and AWS",
        ],
      },
      {
        name: "Environment configs",
        sub: "terragrunt · non-prod / prod",
        flow: "L1",
        desc: "Each AWS account and region has its own Terragrunt tree: non-production and production are kept fully separate, and changes are promoted from one to the other on purpose.",
        built: [
          "Repeatable checklist for changing a module and propagating it",
          "IPAM & CIDR collision checks",
          "Nightly dependency graph of Terragrunt configs, for AI agents to use as context",
        ],
      },
      {
        name: "Cluster foundations",
        sub: "argo cd · helm",
        flow: "L2",
        desc: "The components every cluster needs: ingress, DNS, autoscaling, observability, secrets and Crossplane. Five Argo CD control planes manage about 30 clusters.",
        built: [
          "Scaled Argo CD controllers",
          "NodeLocal DNS + CoreDNS alerting",
          "KEDA autoscaling for every app",
          "External Secrets with versioned Vault secrets and hot reload",
        ],
      },
      {
        name: "Cluster overrides",
        sub: "per-cluster values",
        flow: "L3",
        desc: "Changes for one cluster at a time, so each role (web, workers, encryption, AI gateway, observability, CI) gets the configuration it needs.",
        built: [
          "Dedicated AI-gateway and model-access clusters",
          "Global maintenance-pause flags for Crossplane and cron jobs",
        ],
      },
      {
        name: "Parcels",
        sub: "service deploy YAML → argo apps",
        flow: "L4",
        desc: "The interface service teams use: they write simple YAML, and a workflow resolves variables and generates Argo CD applications. Around 89 production service groups deploy this way.",
        built: [
          "Validation that rejects bad parcel files before they merge",
          "Automated rollout of V2 secret references across services",
          "Zero-downtime dual-credential rotation",
        ],
      },
      {
        name: "Chart library",
        sub: "shared helm charts",
        flow: "L5",
        desc: "The paved road itself: Helm charts that let a team get an IAM role, a queue or a database by asking for it in YAML.",
        built: [
          "Charts for IAM, Lambda, SQS/DLQ, DocumentDB, ElastiCache, CloudWatch alarms",
          "Flyway migrations for MongoDB & Postgres",
          "Crossplane composites: ElastiCache, IAM roles, Bedrock guardrails",
        ],
      },
    ];

    const list = $("#layers"),
      detail = $("#layer-detail");
    if (!list) return;
    list.innerHTML = layers
      .map(
        (l, i) => `
      <li><button role="tab" id="layer-${i}" aria-controls="layer-detail" aria-selected="${i === 0}" tabindex="${i === 0 ? 0 : -1}">
        <span class="layer-num">${l.flow}</span>
        <span class="layer-name">${l.name}<small>${l.sub}</small></span>
        <span class="layer-flow">${i < layers.length - 1 ? "↓" : "◆"}</span>
      </button></li>`,
      )
      .join("");

    const buttons = $$("button", list);
    function select(i, focus) {
      buttons.forEach((b, j) => {
        b.setAttribute("aria-selected", j === i);
        b.tabIndex = j === i ? 0 : -1;
      });
      if (focus) buttons[i].focus();
      const l = layers[i];
      detail.setAttribute("aria-labelledby", `layer-${i}`);
      detail.innerHTML = `<div class="fade">
        <div class="ld-head">// layer ${l.flow} · ${l.sub}</div>
        <h3>${l.name}</h3>
        <p>${l.desc}</p>
        <ul>${l.built.map((b) => `<li>${b}</li>`).join("")}</ul>
      </div>`;
    }
    buttons.forEach((b, i) => {
      b.addEventListener("click", () => select(i));
      b.addEventListener("keydown", (e) => {
        const k = e.key;
        if (k === "ArrowDown" || k === "ArrowRight") {
          e.preventDefault();
          select((i + 1) % buttons.length, true);
        }
        if (k === "ArrowUp" || k === "ArrowLeft") {
          e.preventDefault();
          select((i - 1 + buttons.length) % buttons.length, true);
        }
      });
    });
    select(0);
  }

  /* ---------------------------------------------------------------
   * Small interactions
   * ------------------------------------------------------------- */
  function filters() {
    const chips = $$(".chip");
    const cards = $$("#cards .card");
    chips.forEach((c) =>
      c.addEventListener("click", () => {
        chips.forEach((x) => x.classList.toggle("active", x === c));
        const f = c.dataset.filter;
        cards.forEach((card) =>
          card.classList.toggle(
            "hidden",
            f !== "all" && !card.dataset.tags.split(" ").includes(f),
          ),
        );
      }),
    );
  }

  function reveal() {
    const els = $$(".reveal");
    if (reduced || !("IntersectionObserver" in window))
      return els.forEach((e) => e.classList.add("in"));
    const io = new IntersectionObserver(
      (entries) =>
        entries.forEach((en) => {
          if (en.isIntersecting) {
            en.target.classList.add("in");
            io.unobserve(en.target);
          }
        }),
      { threshold: 0.12, rootMargin: "0px 0px -40px 0px" },
    );
    els.forEach((e) => io.observe(e));
  }

  function nav() {
    const bar = $("#nav");
    const onScroll = () =>
      bar.classList.toggle("scrolled", window.scrollY > 30);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });

    const links = $$(".nav li a");
    const io = new IntersectionObserver(
      (entries) =>
        entries.forEach((en) => {
          if (en.isIntersecting)
            links.forEach((a) =>
              a.classList.toggle(
                "active",
                a.getAttribute("href") === "#" + en.target.id,
              ),
            );
        }),
      { rootMargin: "-45% 0px -50% 0px" },
    );
    links.forEach((a) => {
      const s = $(a.getAttribute("href"));
      if (s) io.observe(s);
    });
  }

  function spotlight() {
    $$(".pillar").forEach((p) =>
      p.addEventListener("pointermove", (e) => {
        const r = p.getBoundingClientRect();
        p.style.setProperty("--mx", `${e.clientX - r.left}px`);
        p.style.setProperty("--my", `${e.clientY - r.top}px`);
      }),
    );
  }

  $("#year").textContent = new Date().getFullYear();
  mesh();
  terminal();
  explorer();
  filters();
  reveal();
  nav();
  spotlight();
})();
