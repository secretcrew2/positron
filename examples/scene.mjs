const eq = String.raw;

export default {
  "title": "Projectile Motion & Parabolic Trajectory",
  "brandIntro": true,
  "domain": "Classical Mechanics",
  "audio": {
    "src": "../assets/voiceover.m4a",
    "fps": 60
  },
  "keywords": [
    "parabolic",
    "projectile",
    "velocity",
    "derivative",
    "acceleration",
    "range"
  ],
  "grid": {
    "ox": 480,
    "oy": 760,
    "sx": 22,
    "sy": 20
  },
  "axes": {
    "xLabel": "x (m)",
    "yLabel": "y (m)"
  },
  "leftRail": {
    "anchorEquationLatex": "y(x) = x \\tan\\theta - \\frac{g x^2}{2 v_0^2 \\cos^2\\theta}",
    "tocItems": [
      "1. Launch & Trajectory",
      "2. Peak Height & Symmetry",
      "3. Velocity & Acceleration",
      "4. Range & Summary"
    ]
  },
  "steps": [
    {
      "at": 0,
      "label": "Launch & Trajectory",
      "equation": "y(x) = 1.0x - 0.05x^2",
      "shelf": "top",
      "derivationOverlay": false
    },
    {
      "at": 4.2,
      "label": "Peak Height & Symmetry",
      "equation": "x_{\\text{peak}} = 10\\text{ m},\\quad y_{\\text{max}} = 5\\text{ m}",
      "shelf": "top",
      "derivationOverlay": false,
      "promoteMainEq": {
        "id": "main-1",
        "latex": "y_{\\max} = \\frac{v_0^2 \\sin^2\\theta}{2g}"
      }
    },
    {
      "at": 8,
      "label": "Velocity & Acceleration",
      "derivationBlockId": "deriv-kinematics",
      "equation": "\\vec{v}(t) = \\frac{d\\vec{r}}{dt},\\quad \\vec{a} = -g\\hat{j}",
      "shelf": "bottom",
      "derivationOverlay": true,
      "parkRightTop": [
        {
          "id": "rt-1",
          "latex": "x(t) = v_0 \\cos\\theta \\cdot t"
        },
        {
          "id": "rt-2",
          "latex": "y(t) = v_0 \\sin\\theta \\cdot t - \\frac{1}{2}gt^2"
        }
      ],
      "promoteMainEq": {
        "id": "main-2",
        "latex": "R = \\frac{v_0^2 \\sin(2\\theta)}{g}"
      }
    },
    {
      "at": 12.5,
      "label": "Range & Summary",
      "equation": "R = 20\\text{ m}\\text{ at }x = 20\\text{ m}",
      "shelf": "top",
      "derivationOverlay": false,
      "exitDerivationOverlay": true
    }
  ],
  "elements": [
    {
      "id": "ground-line",
      "type": "line",
      "from": [
        0,
        0
      ],
      "to": [
        24,
        0
      ],
      "color": "chalk",
      "width": 3,
      "at": 0.1,
      "duration": 0.6
    },
    {
      "id": "trajectory-plot",
      "type": "plot",
      "expr": "1.0 * x - 0.05 * x ** 2",
      "domain": [
        0,
        20
      ],
      "samples": 80,
      "color": "cyan",
      "width": 5,
      "at": 0.4,
      "duration": 1.6
    },
    {
      "id": "launch-node",
      "type": "node",
      "pos": [
        0,
        0
      ],
      "r": 10,
      "label": "O",
      "color": "cyan",
      "at": 0.4,
      "duration": 0.4
    },
    {
      "id": "peak-guide",
      "type": "dashedLine",
      "from": [
        10,
        0
      ],
      "to": [
        10,
        5
      ],
      "color": "muted",
      "width": 2,
      "dash": "8 8",
      "at": 4.3,
      "duration": 0.5,
      "hideAt": 12
    },
    {
      "id": "peak-node",
      "type": "node",
      "pos": [
        10,
        5
      ],
      "r": 11,
      "label": "Peak",
      "color": "amber",
      "at": 4.5,
      "duration": 0.4,
      "hideAt": 12
    },
    {
      "id": "peak-pill",
      "type": "latexPill",
      "latex": "v_y = 0,\\; y_{\\max} = 5\\text{ m}",
      "pos": [
        860,
        420
      ],
      "unit": "px",
      "boxWidth": 250,
      "boxHeight": 64,
      "color": "amber",
      "at": 4.7,
      "duration": 0.4,
      "hideAt": 7.9
    },
    {
      "id": "gravity-arrow",
      "type": "arrow",
      "from": [
        10,
        5
      ],
      "to": [
        10,
        1.5
      ],
      "color": "danger",
      "width": 4,
      "at": 12.7,
      "duration": 0.6
    },
    {
      "id": "range-pill",
      "type": "prosePill",
      "text": "Landing at x = 20 m",
      "pos": [
        940,
        790
      ],
      "unit": "px",
      "boxWidth": 220,
      "boxHeight": 44,
      "color": "cyan",
      "at": 13,
      "duration": 0.4,
      "hideAt": 15
    }
  ],
  "camera": [
    {
      "at": 0.8,
      "center": [
        760,
        620
      ],
      "zoom": 1.35,
      "duration": 0.8
    },
    {
      "at": 2.8,
      "center": [
        960,
        540
      ],
      "zoom": 1,
      "duration": 0.75
    },
    {
      "at": 4.6,
      "center": [
        740,
        650
      ],
      "zoom": 1.45,
      "duration": 0.8
    },
    {
      "at": 7.2,
      "center": [
        960,
        540
      ],
      "zoom": 1,
      "duration": 0.8
    }
  ]
}
