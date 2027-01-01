/**
 * Public Aggregated LLM Evaluation Index (AA-Index)
 * Strictly aggregate capability scores only — zero task metadata, prompts, or traces.
 */
window.EVAL_LEADERBOARD_DATA = {
  "updated_at": "2027-01-01",
  "model_count": 26,
  "pillars": [
    {
      "id": "systems_eng",
      "label_zh": "系统与底层工程",
      "label_en": "Systems & Infra",
      "short_zh": "系统工程",
      "short_en": "Systems",
      "defaultWeight": 25,
      "color": "#2563eb",
      "desc_zh": "底层系统实现、复杂协议工程与长程排障能力",
      "desc_en": "Low-level systems implementation, protocol engineering & long-horizon debugging"
    },
    {
      "id": "formal_math",
      "label_zh": "形式化数学",
      "label_en": "Formal Math",
      "short_zh": "形式数学",
      "short_en": "Formal Math",
      "defaultWeight": 20,
      "color": "#0f766e",
      "desc_zh": "严格机器可验证的数学定理与形式化证明能力",
      "desc_en": "Machine-checked mathematical reasoning and formal theorem proving"
    },
    {
      "id": "sci_algo",
      "label_zh": "算法与科学计算",
      "label_en": "Algorithms & Science",
      "short_zh": "科研算法",
      "short_en": "Sci & Algo",
      "defaultWeight": 18,
      "color": "#059669",
      "desc_zh": "数值仿真、精密几何、密码与组合优化算法能力",
      "desc_en": "Numerical simulation, computational geometry, cryptography & optimization"
    },
    {
      "id": "visual_coding",
      "label_zh": "视觉与交互工程",
      "label_en": "Visual Coding",
      "short_zh": "视觉交互",
      "short_en": "Visual",
      "defaultWeight": 15,
      "color": "#db2777",
      "desc_zh": "三维可视化、物理渲染与复杂前端交互构建能力",
      "desc_en": "3D visualization, physical rendering & complex interactive engineering"
    },
    {
      "id": "compilers_fv",
      "label_zh": "编译器与形式化验证",
      "label_en": "Compilers & Verification",
      "short_zh": "编译验证",
      "short_en": "Compilers",
      "defaultWeight": 12,
      "color": "#7c3aed",
      "desc_zh": "程序分析、求解器、编译优化与形式化验证能力",
      "desc_en": "Program analysis, solvers, compiler optimization & formal verification"
    },
    {
      "id": "embodied_plan",
      "label_zh": "空间推理与规划",
      "label_en": "Spatial & Planning",
      "short_zh": "空间规划",
      "short_en": "Planning",
      "defaultWeight": 10,
      "color": "#d97706",
      "desc_zh": "物理约束推理、长程状态规划与决策控制能力",
      "desc_en": "Physical constraint reasoning, long-horizon state planning & control"
    }
  ],
  "presets": [
    {
      "id": "default",
      "label_zh": "默认重要度",
      "label_en": "Balanced",
      "w": {
        "systems_eng": 25,
        "formal_math": 20,
        "sci_algo": 18,
        "visual_coding": 15,
        "compilers_fv": 12,
        "embodied_plan": 10
      }
    },
    {
      "id": "equal",
      "label_zh": "六维等权",
      "label_en": "Equal 6-Pillar",
      "w": {
        "systems_eng": 17,
        "formal_math": 17,
        "sci_algo": 17,
        "visual_coding": 17,
        "compilers_fv": 16,
        "embodied_plan": 16
      }
    },
    {
      "id": "systems",
      "label_zh": "硬核系统工程",
      "label_en": "Systems Heavy",
      "w": {
        "systems_eng": 35,
        "compilers_fv": 22,
        "sci_algo": 18,
        "formal_math": 10,
        "embodied_plan": 10,
        "visual_coding": 5
      }
    },
    {
      "id": "research",
      "label_zh": "科研与数学",
      "label_en": "Research & Math",
      "w": {
        "formal_math": 35,
        "sci_algo": 28,
        "compilers_fv": 15,
        "embodied_plan": 10,
        "systems_eng": 8,
        "visual_coding": 4
      }
    },
    {
      "id": "visual",
      "label_zh": "视觉与空间",
      "label_en": "Visual & Spatial",
      "w": {
        "visual_coding": 40,
        "embodied_plan": 20,
        "systems_eng": 18,
        "sci_algo": 10,
        "compilers_fv": 7,
        "formal_math": 5
      }
    }
  ],
  "models": [
    {
      "id": "gpt-6-3-astra",
      "name": "GPT-6.3 Astra",
      "lines": [
        "GPT-6.3",
        "Astra"
      ],
      "brand": {
        "family": "OpenAI",
        "code": "O",
        "color": "#1E1E22",
        "darkColor": "#3A3D45"
      },
      "avg_dur_min": 21.7,
      "refused_count": 1,
      "metrics": {
        "pass": {
          "score": 79.89,
          "pillars": {
            "systems_eng": {
              "score": 72.22,
              "se": 0.0
            },
            "formal_math": {
              "score": 65.0,
              "se": 0.0
            },
            "sci_algo": {
              "score": 78.57,
              "se": 0.0
            },
            "visual_coding": {
              "score": 84.62,
              "se": 0.0
            },
            "compilers_fv": {
              "score": 100.0,
              "se": 0.0
            },
            "embodied_plan": {
              "score": 100.0,
              "se": 0.0
            }
          }
        },
        "sub": {
          "score": 88.65,
          "pillars": {
            "systems_eng": {
              "score": 94.24,
              "se": 0.0
            },
            "formal_math": {
              "score": 65.0,
              "se": 0.0
            },
            "sci_algo": {
              "score": 89.69,
              "se": 0.0
            },
            "visual_coding": {
              "score": 92.99,
              "se": 0.0
            },
            "compilers_fv": {
              "score": 100.0,
              "se": 0.0
            },
            "embodied_plan": {
              "score": 100.0,
              "se": 0.0
            }
          }
        },
        "weighted": {
          "score": 66.69,
          "pillars": {
            "systems_eng": {
              "score": 46.02,
              "se": 0.0
            },
            "formal_math": {
              "score": 50.38,
              "se": 0.0
            },
            "sci_algo": {
              "score": 65.1,
              "se": 0.0
            },
            "visual_coding": {
              "score": 75.95,
              "se": 0.0
            },
            "compilers_fv": {
              "score": 100.0,
              "se": 0.0
            },
            "embodied_plan": {
              "score": 100.0,
              "se": 0.0
            }
          }
        },
        "irt": {
          "score": 86.91,
          "pillars": {
            "systems_eng": {
              "score": 83.89,
              "se": 5.67
            },
            "formal_math": {
              "score": 88.91,
              "se": 3.69
            },
            "sci_algo": {
              "score": 86.76,
              "se": 4.86
            },
            "visual_coding": {
              "score": 87.68,
              "se": 4.7
            },
            "compilers_fv": {
              "score": 88.78,
              "se": 4.69
            },
            "embodied_plan": {
              "score": 87.31,
              "se": 5.52
            }
          },
          "elo": 1884,
          "elo_se": 69,
          "theta": 1.92
        }
      }
    },
    {
      "id": "gemini-4-neon",
      "name": "Gemini 4 Neon",
      "lines": [
        "Gemini 4",
        "Neon"
      ],
      "brand": {
        "family": "Google",
        "code": "G",
        "color": "#28A75A",
        "darkColor": "#2EB864"
      },
      "avg_dur_min": 53.4,
      "refused_count": 1,
      "metrics": {
        "pass": {
          "score": 79.4,
          "pillars": {
            "systems_eng": {
              "score": 94.44,
              "se": 0.0
            },
            "formal_math": {
              "score": 55.0,
              "se": 0.0
            },
            "sci_algo": {
              "score": 92.86,
              "se": 0.0
            },
            "visual_coding": {
              "score": 53.85,
              "se": 0.0
            },
            "compilers_fv": {
              "score": 83.33,
              "se": 0.0
            },
            "embodied_plan": {
              "score": 100.0,
              "se": 0.0
            }
          }
        },
        "sub": {
          "score": 86.42,
          "pillars": {
            "systems_eng": {
              "score": 96.67,
              "se": 0.0
            },
            "formal_math": {
              "score": 55.0,
              "se": 0.0
            },
            "sci_algo": {
              "score": 89.29,
              "se": 0.0
            },
            "visual_coding": {
              "score": 88.73,
              "se": 0.0
            },
            "compilers_fv": {
              "score": 98.96,
              "se": 0.0
            },
            "embodied_plan": {
              "score": 100.0,
              "se": 0.0
            }
          }
        },
        "weighted": {
          "score": 70.96,
          "pillars": {
            "systems_eng": {
              "score": 84.79,
              "se": 0.0
            },
            "formal_math": {
              "score": 37.67,
              "se": 0.0
            },
            "sci_algo": {
              "score": 96.68,
              "se": 0.0
            },
            "visual_coding": {
              "score": 40.68,
              "se": 0.0
            },
            "compilers_fv": {
              "score": 72.69,
              "se": 0.0
            },
            "embodied_plan": {
              "score": 100.0,
              "se": 0.0
            }
          }
        },
        "irt": {
          "score": 86.01,
          "pillars": {
            "systems_eng": {
              "score": 90.78,
              "se": 3.6
            },
            "formal_math": {
              "score": 85.02,
              "se": 4.74
            },
            "sci_algo": {
              "score": 89.62,
              "se": 3.98
            },
            "visual_coding": {
              "score": 75.82,
              "se": 7.73
            },
            "compilers_fv": {
              "score": 85.13,
              "se": 5.88
            },
            "embodied_plan": {
              "score": 85.94,
              "se": 6.01
            }
          },
          "elo": 1860,
          "elo_se": 69,
          "theta": 1.801
        }
      }
    },
    {
      "id": "gemini-helium",
      "name": "Gemini Helium",
      "lines": [
        "Gemini",
        "Helium"
      ],
      "brand": {
        "family": "Google",
        "code": "G",
        "color": "#28A75A",
        "darkColor": "#2EB864"
      },
      "avg_dur_min": 61.1,
      "refused_count": 1,
      "metrics": {
        "pass": {
          "score": 67.25,
          "pillars": {
            "systems_eng": {
              "score": 77.78,
              "se": 0.0
            },
            "formal_math": {
              "score": 35.0,
              "se": 0.0
            },
            "sci_algo": {
              "score": 64.29,
              "se": 0.0
            },
            "visual_coding": {
              "score": 61.54,
              "se": 0.0
            },
            "compilers_fv": {
              "score": 83.33,
              "se": 0.0
            },
            "embodied_plan": {
              "score": 100.0,
              "se": 0.0
            }
          }
        },
        "sub": {
          "score": 80.08,
          "pillars": {
            "systems_eng": {
              "score": 92.55,
              "se": 0.0
            },
            "formal_math": {
              "score": 35.0,
              "se": 0.0
            },
            "sci_algo": {
              "score": 87.64,
              "se": 0.0
            },
            "visual_coding": {
              "score": 82.26,
              "se": 0.0
            },
            "compilers_fv": {
              "score": 98.61,
              "se": 0.0
            },
            "embodied_plan": {
              "score": 100.0,
              "se": 0.0
            }
          }
        },
        "weighted": {
          "score": 47.64,
          "pillars": {
            "systems_eng": {
              "score": 45.41,
              "se": 0.0
            },
            "formal_math": {
              "score": 17.26,
              "se": 0.0
            },
            "sci_algo": {
              "score": 38.76,
              "se": 0.0
            },
            "visual_coding": {
              "score": 29.78,
              "se": 0.0
            },
            "compilers_fv": {
              "score": 94.96,
              "se": 0.0
            },
            "embodied_plan": {
              "score": 100.0,
              "se": 0.0
            }
          }
        },
        "irt": {
          "score": 68.0,
          "pillars": {
            "systems_eng": {
              "score": 73.33,
              "se": 7.95
            },
            "formal_math": {
              "score": 63.98,
              "se": 8.78
            },
            "sci_algo": {
              "score": 66.93,
              "se": 9.14
            },
            "visual_coding": {
              "score": 63.93,
              "se": 9.55
            },
            "compilers_fv": {
              "score": 70.21,
              "se": 9.37
            },
            "embodied_plan": {
              "score": 68.11,
              "se": 10.74
            }
          },
          "elo": 1647,
          "elo_se": 63,
          "theta": 0.734
        }
      }
    },
    {
      "id": "gpt-6-astra",
      "name": "GPT-6 Astra",
      "lines": [
        "GPT-6",
        "Astra"
      ],
      "brand": {
        "family": "OpenAI",
        "code": "O",
        "color": "#1E1E22",
        "darkColor": "#3A3D45"
      },
      "avg_dur_min": 14.1,
      "refused_count": 2,
      "metrics": {
        "pass": {
          "score": 56.38,
          "pillars": {
            "systems_eng": {
              "score": 55.56,
              "se": 0.0
            },
            "formal_math": {
              "score": 20.0,
              "se": 0.0
            },
            "sci_algo": {
              "score": 64.29,
              "se": 0.0
            },
            "visual_coding": {
              "score": 46.15,
              "se": 0.0
            },
            "compilers_fv": {
              "score": 83.33,
              "se": 0.0
            },
            "embodied_plan": {
              "score": 100.0,
              "se": 0.0
            }
          }
        },
        "sub": {
          "score": 73.15,
          "pillars": {
            "systems_eng": {
              "score": 85.53,
              "se": 0.0
            },
            "formal_math": {
              "score": 20.0,
              "se": 0.0
            },
            "sci_algo": {
              "score": 78.04,
              "se": 0.0
            },
            "visual_coding": {
              "score": 79.81,
              "se": 0.0
            },
            "compilers_fv": {
              "score": 97.92,
              "se": 0.0
            },
            "embodied_plan": {
              "score": 100.0,
              "se": 0.0
            }
          }
        },
        "weighted": {
          "score": 38.07,
          "pillars": {
            "systems_eng": {
              "score": 34.71,
              "se": 0.0
            },
            "formal_math": {
              "score": 4.12,
              "se": 0.0
            },
            "sci_algo": {
              "score": 36.96,
              "se": 0.0
            },
            "visual_coding": {
              "score": 21.26,
              "se": 0.0
            },
            "compilers_fv": {
              "score": 72.69,
              "se": 0.0
            },
            "embodied_plan": {
              "score": 100.0,
              "se": 0.0
            }
          }
        },
        "irt": {
          "score": 46.77,
          "pillars": {
            "systems_eng": {
              "score": 46.4,
              "se": 9.54
            },
            "formal_math": {
              "score": 40.09,
              "se": 9.58
            },
            "sci_algo": {
              "score": 53.11,
              "se": 10.19
            },
            "visual_coding": {
              "score": 41.54,
              "se": 9.88
            },
            "compilers_fv": {
              "score": 54.54,
              "se": 10.9
            },
            "embodied_plan": {
              "score": 48.17,
              "se": 12.21
            }
          },
          "elo": 1475,
          "elo_se": 61,
          "theta": -0.126
        }
      }
    },
    {
      "id": "kimi-k3-2-flash",
      "name": "Kimi K3.2 Flash",
      "lines": [
        "Kimi K3.2",
        "Flash"
      ],
      "brand": {
        "family": "Moonshot Kimi",
        "code": "K",
        "color": "#1B84F2",
        "darkColor": "#3394F8"
      },
      "avg_dur_min": 131.2,
      "refused_count": 0,
      "metrics": {
        "pass": {
          "score": 53.86,
          "pillars": {
            "systems_eng": {
              "score": 50.0,
              "se": 0.0
            },
            "formal_math": {
              "score": 25.0,
              "se": 0.0
            },
            "sci_algo": {
              "score": 57.14,
              "se": 0.0
            },
            "visual_coding": {
              "score": 53.85,
              "se": 0.0
            },
            "compilers_fv": {
              "score": 66.67,
              "se": 0.0
            },
            "embodied_plan": {
              "score": 100.0,
              "se": 0.0
            }
          }
        },
        "sub": {
          "score": 76.62,
          "pillars": {
            "systems_eng": {
              "score": 89.16,
              "se": 0.0
            },
            "formal_math": {
              "score": 25.0,
              "se": 0.0
            },
            "sci_algo": {
              "score": 86.03,
              "se": 0.0
            },
            "visual_coding": {
              "score": 88.69,
              "se": 0.0
            },
            "compilers_fv": {
              "score": 87.85,
              "se": 0.0
            },
            "embodied_plan": {
              "score": 100.0,
              "se": 0.0
            }
          }
        },
        "weighted": {
          "score": 34.1,
          "pillars": {
            "systems_eng": {
              "score": 19.79,
              "se": 0.0
            },
            "formal_math": {
              "score": 12.12,
              "se": 0.0
            },
            "sci_algo": {
              "score": 29.77,
              "se": 0.0
            },
            "visual_coding": {
              "score": 36.03,
              "se": 0.0
            },
            "compilers_fv": {
              "score": 49.7,
              "se": 0.0
            },
            "embodied_plan": {
              "score": 100.0,
              "se": 0.0
            }
          }
        },
        "irt": {
          "score": 44.37,
          "pillars": {
            "systems_eng": {
              "score": 41.47,
              "se": 9.25
            },
            "formal_math": {
              "score": 42.5,
              "se": 9.7
            },
            "sci_algo": {
              "score": 47.4,
              "se": 10.16
            },
            "visual_coding": {
              "score": 44.09,
              "se": 10.04
            },
            "compilers_fv": {
              "score": 47.96,
              "se": 10.93
            },
            "embodied_plan": {
              "score": 45.97,
              "se": 12.13
            }
          },
          "elo": 1456,
          "elo_se": 61,
          "theta": -0.218
        }
      }
    },
    {
      "id": "claude-opus-5-6",
      "name": "Claude Opus 5.6",
      "lines": [
        "Claude Opus",
        "5.6"
      ],
      "brand": {
        "family": "Anthropic",
        "code": "A",
        "color": "#CC7B5C",
        "darkColor": "#D4886A"
      },
      "avg_dur_min": 213.6,
      "refused_count": 4,
      "metrics": {
        "pass": {
          "score": 50.55,
          "pillars": {
            "systems_eng": {
              "score": 50.0,
              "se": 0.0
            },
            "formal_math": {
              "score": 20.0,
              "se": 0.0
            },
            "sci_algo": {
              "score": 57.14,
              "se": 0.0
            },
            "visual_coding": {
              "score": 38.46,
              "se": 0.0
            },
            "compilers_fv": {
              "score": 66.67,
              "se": 0.0
            },
            "embodied_plan": {
              "score": 100.0,
              "se": 0.0
            }
          }
        },
        "sub": {
          "score": 70.84,
          "pillars": {
            "systems_eng": {
              "score": 81.81,
              "se": 0.0
            },
            "formal_math": {
              "score": 20.0,
              "se": 0.0
            },
            "sci_algo": {
              "score": 86.83,
              "se": 0.0
            },
            "visual_coding": {
              "score": 73.37,
              "se": 0.0
            },
            "compilers_fv": {
              "score": 81.25,
              "se": 0.0
            },
            "embodied_plan": {
              "score": 100.0,
              "se": 0.0
            }
          }
        },
        "weighted": {
          "score": 33.34,
          "pillars": {
            "systems_eng": {
              "score": 34.45,
              "se": 0.0
            },
            "formal_math": {
              "score": 4.12,
              "se": 0.0
            },
            "sci_algo": {
              "score": 24.73,
              "se": 0.0
            },
            "visual_coding": {
              "score": 12.4,
              "se": 0.0
            },
            "compilers_fv": {
              "score": 63.29,
              "se": 0.0
            },
            "embodied_plan": {
              "score": 100.0,
              "se": 0.0
            }
          }
        },
        "irt": {
          "score": 37.92,
          "pillars": {
            "systems_eng": {
              "score": 37.65,
              "se": 8.91
            },
            "formal_math": {
              "score": 34.54,
              "se": 9.13
            },
            "sci_algo": {
              "score": 42.87,
              "se": 9.95
            },
            "visual_coding": {
              "score": 32.05,
              "se": 8.86
            },
            "compilers_fv": {
              "score": 42.71,
              "se": 10.71
            },
            "embodied_plan": {
              "score": 39.55,
              "se": 11.63
            }
          },
          "elo": 1401,
          "elo_se": 61,
          "theta": -0.495
        }
      }
    },
    {
      "id": "claude-haiku-5-5",
      "name": "Claude Haiku 5.5",
      "lines": [
        "Claude Haiku",
        "5.5"
      ],
      "brand": {
        "family": "Anthropic",
        "code": "A",
        "color": "#CC7B5C",
        "darkColor": "#D4886A"
      },
      "avg_dur_min": 236.2,
      "refused_count": 2,
      "metrics": {
        "pass": {
          "score": 49.92,
          "pillars": {
            "systems_eng": {
              "score": 44.44,
              "se": 0.0
            },
            "formal_math": {
              "score": 20.0,
              "se": 0.0
            },
            "sci_algo": {
              "score": 35.71,
              "se": 0.0
            },
            "visual_coding": {
              "score": 69.23,
              "se": 0.0
            },
            "compilers_fv": {
              "score": 66.67,
              "se": 0.0
            },
            "embodied_plan": {
              "score": 100.0,
              "se": 0.0
            }
          }
        },
        "sub": {
          "score": 67.49,
          "pillars": {
            "systems_eng": {
              "score": 74.82,
              "se": 0.0
            },
            "formal_math": {
              "score": 20.0,
              "se": 0.0
            },
            "sci_algo": {
              "score": 76.53,
              "se": 0.0
            },
            "visual_coding": {
              "score": 76.34,
              "se": 0.0
            },
            "compilers_fv": {
              "score": 79.63,
              "se": 0.0
            },
            "embodied_plan": {
              "score": 100.0,
              "se": 0.0
            }
          }
        },
        "weighted": {
          "score": 31.31,
          "pillars": {
            "systems_eng": {
              "score": 23.39,
              "se": 0.0
            },
            "formal_math": {
              "score": 4.12,
              "se": 0.0
            },
            "sci_algo": {
              "score": 10.54,
              "se": 0.0
            },
            "visual_coding": {
              "score": 45.17,
              "se": 0.0
            },
            "compilers_fv": {
              "score": 49.7,
              "se": 0.0
            },
            "embodied_plan": {
              "score": 100.0,
              "se": 0.0
            }
          }
        },
        "irt": {
          "score": 37.4,
          "pillars": {
            "systems_eng": {
              "score": 34.35,
              "se": 8.53
            },
            "formal_math": {
              "score": 34.54,
              "se": 9.13
            },
            "sci_algo": {
              "score": 31.45,
              "se": 8.71
            },
            "visual_coding": {
              "score": 47.78,
              "se": 10.19
            },
            "compilers_fv": {
              "score": 42.71,
              "se": 10.71
            },
            "embodied_plan": {
              "score": 39.55,
              "se": 11.63
            }
          },
          "elo": 1401,
          "elo_se": 61,
          "theta": -0.495
        }
      }
    },
    {
      "id": "kimi-k3-1-pro",
      "name": "Kimi K3.1 Pro",
      "lines": [
        "Kimi K3.1",
        "Pro"
      ],
      "brand": {
        "family": "Moonshot Kimi",
        "code": "K",
        "color": "#1B84F2",
        "darkColor": "#3394F8"
      },
      "avg_dur_min": 173.7,
      "refused_count": 0,
      "metrics": {
        "pass": {
          "score": 47.53,
          "pillars": {
            "systems_eng": {
              "score": 55.56,
              "se": 0.0
            },
            "formal_math": {
              "score": 25.0,
              "se": 0.0
            },
            "sci_algo": {
              "score": 42.86,
              "se": 0.0
            },
            "visual_coding": {
              "score": 46.15,
              "se": 0.0
            },
            "compilers_fv": {
              "score": 33.33,
              "se": 0.0
            },
            "embodied_plan": {
              "score": 100.0,
              "se": 0.0
            }
          }
        },
        "sub": {
          "score": 70.41,
          "pillars": {
            "systems_eng": {
              "score": 86.49,
              "se": 0.0
            },
            "formal_math": {
              "score": 25.0,
              "se": 0.0
            },
            "sci_algo": {
              "score": 87.55,
              "se": 0.0
            },
            "visual_coding": {
              "score": 69.17,
              "se": 0.0
            },
            "compilers_fv": {
              "score": 63.77,
              "se": 0.0
            },
            "embodied_plan": {
              "score": 100.0,
              "se": 0.0
            }
          }
        },
        "weighted": {
          "score": 26.19,
          "pillars": {
            "systems_eng": {
              "score": 28.44,
              "se": 0.0
            },
            "formal_math": {
              "score": 10.48,
              "se": 0.0
            },
            "sci_algo": {
              "score": 14.82,
              "se": 0.0
            },
            "visual_coding": {
              "score": 17.2,
              "se": 0.0
            },
            "compilers_fv": {
              "score": 14.45,
              "se": 0.0
            },
            "embodied_plan": {
              "score": 100.0,
              "se": 0.0
            }
          }
        },
        "irt": {
          "score": 36.16,
          "pillars": {
            "systems_eng": {
              "score": 39.82,
              "se": 9.11
            },
            "formal_math": {
              "score": 36.89,
              "se": 9.35
            },
            "sci_algo": {
              "score": 33.71,
              "se": 9.03
            },
            "visual_coding": {
              "score": 34.36,
              "se": 9.18
            },
            "compilers_fv": {
              "score": 32.14,
              "se": 9.56
            },
            "embodied_plan": {
              "score": 37.49,
              "se": 11.38
            }
          },
          "elo": 1383,
          "elo_se": 61,
          "theta": -0.587
        }
      }
    },
    {
      "id": "minimax-m4",
      "name": "MiniMax-M4",
      "lines": [
        "MiniMax-M4",
        ""
      ],
      "brand": {
        "family": "MiniMax",
        "code": "M",
        "color": "#E12B68",
        "darkColor": "#EE427B"
      },
      "avg_dur_min": 139.4,
      "refused_count": 0,
      "metrics": {
        "pass": {
          "score": 40.94,
          "pillars": {
            "systems_eng": {
              "score": 38.89,
              "se": 0.0
            },
            "formal_math": {
              "score": 20.0,
              "se": 0.0
            },
            "sci_algo": {
              "score": 28.57,
              "se": 0.0
            },
            "visual_coding": {
              "score": 53.85,
              "se": 0.0
            },
            "compilers_fv": {
              "score": 33.33,
              "se": 0.0
            },
            "embodied_plan": {
              "score": 100.0,
              "se": 0.0
            }
          }
        },
        "sub": {
          "score": 70.07,
          "pillars": {
            "systems_eng": {
              "score": 86.05,
              "se": 0.0
            },
            "formal_math": {
              "score": 20.0,
              "se": 0.0
            },
            "sci_algo": {
              "score": 74.82,
              "se": 0.0
            },
            "visual_coding": {
              "score": 84.22,
              "se": 0.0
            },
            "compilers_fv": {
              "score": 70.49,
              "se": 0.0
            },
            "embodied_plan": {
              "score": 100.0,
              "se": 0.0
            }
          }
        },
        "weighted": {
          "score": 24.48,
          "pillars": {
            "systems_eng": {
              "score": 12.94,
              "se": 0.0
            },
            "formal_math": {
              "score": 4.12,
              "se": 0.0
            },
            "sci_algo": {
              "score": 10.32,
              "se": 0.0
            },
            "visual_coding": {
              "score": 31.22,
              "se": 0.0
            },
            "compilers_fv": {
              "score": 32.35,
              "se": 0.0
            },
            "embodied_plan": {
              "score": 100.0,
              "se": 0.0
            }
          }
        },
        "irt": {
          "score": 25.86,
          "pillars": {
            "systems_eng": {
              "score": 24.82,
              "se": 7.06
            },
            "formal_math": {
              "score": 26.72,
              "se": 8.05
            },
            "sci_algo": {
              "score": 21.34,
              "se": 6.78
            },
            "visual_coding": {
              "score": 31.24,
              "se": 8.75
            },
            "compilers_fv": {
              "score": 24.87,
              "se": 8.23
            },
            "embodied_plan": {
              "score": 27.96,
              "se": 9.71
            }
          },
          "elo": 1290,
          "elo_se": 61,
          "theta": -1.051
        }
      }
    },
    {
      "id": "claude-sonnet-5-6",
      "name": "Claude Sonnet 5.6",
      "lines": [
        "Claude Sonnet",
        "5.6"
      ],
      "brand": {
        "family": "Anthropic",
        "code": "A",
        "color": "#CC7B5C",
        "darkColor": "#D4886A"
      },
      "avg_dur_min": 174.7,
      "refused_count": 6,
      "metrics": {
        "pass": {
          "score": 39.34,
          "pillars": {
            "systems_eng": {
              "score": 61.11,
              "se": 0.0
            },
            "formal_math": {
              "score": 15.0,
              "se": 0.0
            },
            "sci_algo": {
              "score": 28.57,
              "se": 0.0
            },
            "visual_coding": {
              "score": 46.15,
              "se": 0.0
            },
            "compilers_fv": {
              "score": 33.33,
              "se": 0.0
            },
            "embodied_plan": {
              "score": 50.0,
              "se": 0.0
            }
          }
        },
        "sub": {
          "score": 68.91,
          "pillars": {
            "systems_eng": {
              "score": 89.29,
              "se": 0.0
            },
            "formal_math": {
              "score": 15.0,
              "se": 0.0
            },
            "sci_algo": {
              "score": 78.32,
              "se": 0.0
            },
            "visual_coding": {
              "score": 71.02,
              "se": 0.0
            },
            "compilers_fv": {
              "score": 79.05,
              "se": 0.0
            },
            "embodied_plan": {
              "score": 93.48,
              "se": 0.0
            }
          }
        },
        "weighted": {
          "score": 17.75,
          "pillars": {
            "systems_eng": {
              "score": 30.36,
              "se": 0.0
            },
            "formal_math": {
              "score": 2.93,
              "se": 0.0
            },
            "sci_algo": {
              "score": 8.08,
              "se": 0.0
            },
            "visual_coding": {
              "score": 17.94,
              "se": 0.0
            },
            "compilers_fv": {
              "score": 17.35,
              "se": 0.0
            },
            "embodied_plan": {
              "score": 33.5,
              "se": 0.0
            }
          }
        },
        "irt": {
          "score": 28.53,
          "pillars": {
            "systems_eng": {
              "score": 38.16,
              "se": 8.96
            },
            "formal_math": {
              "score": 24.69,
              "se": 7.69
            },
            "sci_algo": {
              "score": 22.39,
              "se": 7.01
            },
            "visual_coding": {
              "score": 29.06,
              "se": 8.4
            },
            "compilers_fv": {
              "score": 26.25,
              "se": 8.52
            },
            "embodied_plan": {
              "score": 25.14,
              "se": 9.05
            }
          },
          "elo": 1309,
          "elo_se": 61,
          "theta": -0.957
        }
      }
    },
    {
      "id": "qwen4-max",
      "name": "Qwen4 Max",
      "lines": [
        "Qwen4 Max",
        ""
      ],
      "brand": {
        "family": "Alibaba Qwen",
        "code": "Q",
        "color": "#F97316",
        "darkColor": "#FB842D"
      },
      "avg_dur_min": 105.9,
      "refused_count": 0,
      "metrics": {
        "pass": {
          "score": 38.36,
          "pillars": {
            "systems_eng": {
              "score": 38.89,
              "se": 0.0
            },
            "formal_math": {
              "score": 10.0,
              "se": 0.0
            },
            "sci_algo": {
              "score": 42.86,
              "se": 0.0
            },
            "visual_coding": {
              "score": 46.15,
              "se": 0.0
            },
            "compilers_fv": {
              "score": 16.67,
              "se": 0.0
            },
            "embodied_plan": {
              "score": 100.0,
              "se": 0.0
            }
          }
        },
        "sub": {
          "score": 68.15,
          "pillars": {
            "systems_eng": {
              "score": 82.9,
              "se": 0.0
            },
            "formal_math": {
              "score": 10.0,
              "se": 0.0
            },
            "sci_algo": {
              "score": 84.37,
              "se": 0.0
            },
            "visual_coding": {
              "score": 75.93,
              "se": 0.0
            },
            "compilers_fv": {
              "score": 73.73,
              "se": 0.0
            },
            "embodied_plan": {
              "score": 100.0,
              "se": 0.0
            }
          }
        },
        "weighted": {
          "score": 19.37,
          "pillars": {
            "systems_eng": {
              "score": 12.94,
              "se": 0.0
            },
            "formal_math": {
              "score": 1.25,
              "se": 0.0
            },
            "sci_algo": {
              "score": 13.8,
              "se": 0.0
            },
            "visual_coding": {
              "score": 16.29,
              "se": 0.0
            },
            "compilers_fv": {
              "score": 7.94,
              "se": 0.0
            },
            "embodied_plan": {
              "score": 100.0,
              "se": 0.0
            }
          }
        },
        "irt": {
          "score": 22.41,
          "pillars": {
            "systems_eng": {
              "score": 22.84,
              "se": 6.68
            },
            "formal_math": {
              "score": 18.43,
              "se": 6.33
            },
            "sci_algo": {
              "score": 24.92,
              "se": 7.55
            },
            "visual_coding": {
              "score": 25.31,
              "se": 7.73
            },
            "compilers_fv": {
              "score": 19.0,
              "se": 6.83
            },
            "embodied_plan": {
              "score": 24.55,
              "se": 8.91
            }
          },
          "elo": 1252,
          "elo_se": 62,
          "theta": -1.241
        }
      }
    },
    {
      "id": "glm-5-4",
      "name": "GLM-5.4",
      "lines": [
        "GLM-5.4",
        ""
      ],
      "brand": {
        "family": "Zhipu GLM",
        "code": "Z",
        "color": "#0D8FA6",
        "darkColor": "#19A4BC"
      },
      "avg_dur_min": 84.3,
      "refused_count": 0,
      "metrics": {
        "pass": {
          "score": 36.62,
          "pillars": {
            "systems_eng": {
              "score": 22.22,
              "se": 0.0
            },
            "formal_math": {
              "score": 15.0,
              "se": 0.0
            },
            "sci_algo": {
              "score": 28.57,
              "se": 0.0
            },
            "visual_coding": {
              "score": 46.15,
              "se": 0.0
            },
            "compilers_fv": {
              "score": 50.0,
              "se": 0.0
            },
            "embodied_plan": {
              "score": 100.0,
              "se": 0.0
            }
          }
        },
        "sub": {
          "score": 68.85,
          "pillars": {
            "systems_eng": {
              "score": 78.07,
              "se": 0.0
            },
            "formal_math": {
              "score": 15.0,
              "se": 0.0
            },
            "sci_algo": {
              "score": 78.83,
              "se": 0.0
            },
            "visual_coding": {
              "score": 78.36,
              "se": 0.0
            },
            "compilers_fv": {
              "score": 86.57,
              "se": 0.0
            },
            "embodied_plan": {
              "score": 100.0,
              "se": 0.0
            }
          }
        },
        "weighted": {
          "score": 22.87,
          "pillars": {
            "systems_eng": {
              "score": 7.96,
              "se": 0.0
            },
            "formal_math": {
              "score": 4.57,
              "se": 0.0
            },
            "sci_algo": {
              "score": 9.08,
              "se": 0.0
            },
            "visual_coding": {
              "score": 37.62,
              "se": 0.0
            },
            "compilers_fv": {
              "score": 22.39,
              "se": 0.0
            },
            "embodied_plan": {
              "score": 100.0,
              "se": 0.0
            }
          }
        },
        "irt": {
          "score": 18.91,
          "pillars": {
            "systems_eng": {
              "score": 14.56,
              "se": 4.81
            },
            "formal_math": {
              "score": 19.02,
              "se": 6.48
            },
            "sci_algo": {
              "score": 17.41,
              "se": 5.83
            },
            "visual_coding": {
              "score": 22.92,
              "se": 7.24
            },
            "compilers_fv": {
              "score": 22.95,
              "se": 7.81
            },
            "embodied_plan": {
              "score": 21.36,
              "se": 8.06
            }
          },
          "elo": 1213,
          "elo_se": 63,
          "theta": -1.437
        }
      }
    },
    {
      "id": "kimi-k3",
      "name": "Kimi K3",
      "lines": [
        "Kimi K3",
        ""
      ],
      "brand": {
        "family": "Moonshot Kimi",
        "code": "K",
        "color": "#1B84F2",
        "darkColor": "#3394F8"
      },
      "avg_dur_min": 137.8,
      "refused_count": 0,
      "metrics": {
        "pass": {
          "score": 35.94,
          "pillars": {
            "systems_eng": {
              "score": 33.33,
              "se": 0.0
            },
            "formal_math": {
              "score": 25.0,
              "se": 0.0
            },
            "sci_algo": {
              "score": 28.57,
              "se": 0.0
            },
            "visual_coding": {
              "score": 23.08,
              "se": 0.0
            },
            "compilers_fv": {
              "score": 33.33,
              "se": 0.0
            },
            "embodied_plan": {
              "score": 100.0,
              "se": 0.0
            }
          }
        },
        "sub": {
          "score": 69.24,
          "pillars": {
            "systems_eng": {
              "score": 85.19,
              "se": 0.0
            },
            "formal_math": {
              "score": 25.0,
              "se": 0.0
            },
            "sci_algo": {
              "score": 78.05,
              "se": 0.0
            },
            "visual_coding": {
              "score": 59.19,
              "se": 0.0
            },
            "compilers_fv": {
              "score": 83.45,
              "se": 0.0
            },
            "embodied_plan": {
              "score": 100.0,
              "se": 0.0
            }
          }
        },
        "weighted": {
          "score": 21.98,
          "pillars": {
            "systems_eng": {
              "score": 12.55,
              "se": 0.0
            },
            "formal_math": {
              "score": 7.57,
              "se": 0.0
            },
            "sci_algo": {
              "score": 16.23,
              "se": 0.0
            },
            "visual_coding": {
              "score": 19.03,
              "se": 0.0
            },
            "compilers_fv": {
              "score": 12.98,
              "se": 0.0
            },
            "embodied_plan": {
              "score": 100.0,
              "se": 0.0
            }
          }
        },
        "irt": {
          "score": 19.55,
          "pillars": {
            "systems_eng": {
              "score": 18.63,
              "se": 5.78
            },
            "formal_math": {
              "score": 24.95,
              "se": 7.74
            },
            "sci_algo": {
              "score": 17.41,
              "se": 5.83
            },
            "visual_coding": {
              "score": 15.13,
              "se": 5.34
            },
            "compilers_fv": {
              "score": 19.67,
              "se": 7.01
            },
            "embodied_plan": {
              "score": 21.36,
              "se": 8.06
            }
          },
          "elo": 1213,
          "elo_se": 63,
          "theta": -1.437
        }
      }
    },
    {
      "id": "claude-fable-5-2",
      "name": "Claude Fable 5.2",
      "lines": [
        "Claude Fable",
        "5.2"
      ],
      "brand": {
        "family": "Anthropic",
        "code": "A",
        "color": "#CC7B5C",
        "darkColor": "#D4886A"
      },
      "avg_dur_min": 137.2,
      "refused_count": 1,
      "metrics": {
        "pass": {
          "score": 33.63,
          "pillars": {
            "systems_eng": {
              "score": 38.89,
              "se": 0.0
            },
            "formal_math": {
              "score": 20.0,
              "se": 0.0
            },
            "sci_algo": {
              "score": 28.57,
              "se": 0.0
            },
            "visual_coding": {
              "score": 38.46,
              "se": 0.0
            },
            "compilers_fv": {
              "score": 33.33,
              "se": 0.0
            },
            "embodied_plan": {
              "score": 50.0,
              "se": 0.0
            }
          }
        },
        "sub": {
          "score": 66.46,
          "pillars": {
            "systems_eng": {
              "score": 83.99,
              "se": 0.0
            },
            "formal_math": {
              "score": 20.0,
              "se": 0.0
            },
            "sci_algo": {
              "score": 78.68,
              "se": 0.0
            },
            "visual_coding": {
              "score": 73.72,
              "se": 0.0
            },
            "compilers_fv": {
              "score": 57.41,
              "se": 0.0
            },
            "embodied_plan": {
              "score": 93.48,
              "se": 0.0
            }
          }
        },
        "weighted": {
          "score": 16.37,
          "pillars": {
            "systems_eng": {
              "score": 15.38,
              "se": 0.0
            },
            "formal_math": {
              "score": 7.59,
              "se": 0.0
            },
            "sci_algo": {
              "score": 6.51,
              "se": 0.0
            },
            "visual_coding": {
              "score": 29.33,
              "se": 0.0
            },
            "compilers_fv": {
              "score": 17.35,
              "se": 0.0
            },
            "embodied_plan": {
              "score": 33.5,
              "se": 0.0
            }
          }
        },
        "irt": {
          "score": 20.98,
          "pillars": {
            "systems_eng": {
              "score": 21.88,
              "se": 6.48
            },
            "formal_math": {
              "score": 23.05,
              "se": 7.37
            },
            "sci_algo": {
              "score": 18.36,
              "se": 6.07
            },
            "visual_coding": {
              "score": 21.16,
              "se": 6.86
            },
            "compilers_fv": {
              "score": 20.92,
              "se": 7.32
            },
            "embodied_plan": {
              "score": 19.12,
              "se": 7.4
            }
          },
          "elo": 1232,
          "elo_se": 62,
          "theta": -1.338
        }
      }
    },
    {
      "id": "deepseek-v4-1-flash",
      "name": "DeepSeek V4.1 Flash",
      "lines": [
        "DeepSeek V4.1",
        "Flash"
      ],
      "brand": {
        "family": "DeepSeek",
        "code": "D",
        "color": "#3B5BDB",
        "darkColor": "#4F6EF0"
      },
      "avg_dur_min": 157.5,
      "refused_count": 0,
      "metrics": {
        "pass": {
          "score": 33.48,
          "pillars": {
            "systems_eng": {
              "score": 38.89,
              "se": 0.0
            },
            "formal_math": {
              "score": 10.0,
              "se": 0.0
            },
            "sci_algo": {
              "score": 28.57,
              "se": 0.0
            },
            "visual_coding": {
              "score": 30.77,
              "se": 0.0
            },
            "compilers_fv": {
              "score": 16.67,
              "se": 0.0
            },
            "embodied_plan": {
              "score": 100.0,
              "se": 0.0
            }
          }
        },
        "sub": {
          "score": 63.47,
          "pillars": {
            "systems_eng": {
              "score": 78.31,
              "se": 0.0
            },
            "formal_math": {
              "score": 10.0,
              "se": 0.0
            },
            "sci_algo": {
              "score": 85.49,
              "se": 0.0
            },
            "visual_coding": {
              "score": 58.44,
              "se": 0.0
            },
            "compilers_fv": {
              "score": 64.47,
              "se": 0.0
            },
            "embodied_plan": {
              "score": 100.0,
              "se": 0.0
            }
          }
        },
        "weighted": {
          "score": 17.91,
          "pillars": {
            "systems_eng": {
              "score": 13.74,
              "se": 0.0
            },
            "formal_math": {
              "score": 7.11,
              "se": 0.0
            },
            "sci_algo": {
              "score": 6.51,
              "se": 0.0
            },
            "visual_coding": {
              "score": 8.52,
              "se": 0.0
            },
            "compilers_fv": {
              "score": 5.04,
              "se": 0.0
            },
            "embodied_plan": {
              "score": 100.0,
              "se": 0.0
            }
          }
        },
        "irt": {
          "score": 16.4,
          "pillars": {
            "systems_eng": {
              "score": 19.05,
              "se": 5.88
            },
            "formal_math": {
              "score": 14.51,
              "se": 5.3
            },
            "sci_algo": {
              "score": 15.58,
              "se": 5.34
            },
            "visual_coding": {
              "score": 15.56,
              "se": 5.46
            },
            "compilers_fv": {
              "score": 14.6,
              "se": 5.59
            },
            "embodied_plan": {
              "score": 18.41,
              "se": 7.19
            }
          },
          "elo": 1172,
          "elo_se": 64,
          "theta": -1.639
        }
      }
    },
    {
      "id": "qwen3-8-max",
      "name": "Qwen3.8 Max",
      "lines": [
        "Qwen3.8",
        "Max"
      ],
      "brand": {
        "family": "Alibaba Qwen",
        "code": "Q",
        "color": "#F97316",
        "darkColor": "#FB842D"
      },
      "avg_dur_min": 204.2,
      "refused_count": 0,
      "metrics": {
        "pass": {
          "score": 32.51,
          "pillars": {
            "systems_eng": {
              "score": 33.33,
              "se": 0.0
            },
            "formal_math": {
              "score": 10.0,
              "se": 0.0
            },
            "sci_algo": {
              "score": 42.86,
              "se": 0.0
            },
            "visual_coding": {
              "score": 23.08,
              "se": 0.0
            },
            "compilers_fv": {
              "score": 50.0,
              "se": 0.0
            },
            "embodied_plan": {
              "score": 50.0,
              "se": 0.0
            }
          }
        },
        "sub": {
          "score": 64.92,
          "pillars": {
            "systems_eng": {
              "score": 79.36,
              "se": 0.0
            },
            "formal_math": {
              "score": 10.0,
              "se": 0.0
            },
            "sci_algo": {
              "score": 84.47,
              "se": 0.0
            },
            "visual_coding": {
              "score": 64.95,
              "se": 0.0
            },
            "compilers_fv": {
              "score": 75.0,
              "se": 0.0
            },
            "embodied_plan": {
              "score": 91.3,
              "se": 0.0
            }
          }
        },
        "weighted": {
          "score": 15.52,
          "pillars": {
            "systems_eng": {
              "score": 15.95,
              "se": 0.0
            },
            "formal_math": {
              "score": 1.25,
              "se": 0.0
            },
            "sci_algo": {
              "score": 13.86,
              "se": 0.0
            },
            "visual_coding": {
              "score": 6.29,
              "se": 0.0
            },
            "compilers_fv": {
              "score": 37.44,
              "se": 0.0
            },
            "embodied_plan": {
              "score": 33.5,
              "se": 0.0
            }
          }
        },
        "irt": {
          "score": 17.78,
          "pillars": {
            "systems_eng": {
              "score": 17.76,
              "se": 5.59
            },
            "formal_math": {
              "score": 15.45,
              "se": 5.56
            },
            "sci_algo": {
              "score": 21.5,
              "se": 6.81
            },
            "visual_coding": {
              "score": 14.26,
              "se": 5.1
            },
            "compilers_fv": {
              "score": 21.6,
              "se": 7.49
            },
            "embodied_plan": {
              "score": 16.47,
              "se": 6.57
            }
          },
          "elo": 1193,
          "elo_se": 64,
          "theta": -1.537
        }
      }
    },
    {
      "id": "hunyuan-4",
      "name": "Hunyuan 4",
      "lines": [
        "Hunyuan 4",
        ""
      ],
      "brand": {
        "family": "Tencent Hunyuan",
        "code": "H",
        "color": "#0052D9",
        "darkColor": "#266FE8"
      },
      "avg_dur_min": 269.9,
      "refused_count": 0,
      "metrics": {
        "pass": {
          "score": 22.81,
          "pillars": {
            "systems_eng": {
              "score": 33.33,
              "se": 0.0
            },
            "formal_math": {
              "score": 5.0,
              "se": 0.0
            },
            "sci_algo": {
              "score": 21.43,
              "se": 0.0
            },
            "visual_coding": {
              "score": 30.77,
              "se": 0.0
            },
            "compilers_fv": {
              "score": 0.0,
              "se": 0.0
            },
            "embodied_plan": {
              "score": 50.0,
              "se": 0.0
            }
          }
        },
        "sub": {
          "score": 52.36,
          "pillars": {
            "systems_eng": {
              "score": 69.05,
              "se": 0.0
            },
            "formal_math": {
              "score": 5.0,
              "se": 0.0
            },
            "sci_algo": {
              "score": 63.42,
              "se": 0.0
            },
            "visual_coding": {
              "score": 64.48,
              "se": 0.0
            },
            "compilers_fv": {
              "score": 41.38,
              "se": 0.0
            },
            "embodied_plan": {
              "score": 80.43,
              "se": 0.0
            }
          }
        },
        "weighted": {
          "score": 8.67,
          "pillars": {
            "systems_eng": {
              "score": 11.71,
              "se": 0.0
            },
            "formal_math": {
              "score": 0.5,
              "se": 0.0
            },
            "sci_algo": {
              "score": 5.66,
              "se": 0.0
            },
            "visual_coding": {
              "score": 8.52,
              "se": 0.0
            },
            "compilers_fv": {
              "score": 0.0,
              "se": 0.0
            },
            "embodied_plan": {
              "score": 33.5,
              "se": 0.0
            }
          }
        },
        "irt": {
          "score": 10.26,
          "pillars": {
            "systems_eng": {
              "score": 12.76,
              "se": 4.34
            },
            "formal_math": {
              "score": 8.49,
              "se": 3.42
            },
            "sci_algo": {
              "score": 9.72,
              "se": 3.63
            },
            "visual_coding": {
              "score": 11.13,
              "se": 4.17
            },
            "compilers_fv": {
              "score": 8.1,
              "se": 3.43
            },
            "embodied_plan": {
              "score": 9.82,
              "se": 4.21
            }
          },
          "elo": 1062,
          "elo_se": 69,
          "theta": -2.191
        }
      }
    },
    {
      "id": "mimo-v2-6-pro",
      "name": "MiMo V2.6 Pro",
      "lines": [
        "MiMo V2.6",
        "Pro"
      ],
      "brand": {
        "family": "Xiaomi MiMo",
        "code": "I",
        "color": "#FF6900",
        "darkColor": "#FF7F24"
      },
      "avg_dur_min": 204.5,
      "refused_count": 0,
      "metrics": {
        "pass": {
          "score": 22.78,
          "pillars": {
            "systems_eng": {
              "score": 33.33,
              "se": 0.0
            },
            "formal_math": {
              "score": 0.0,
              "se": 0.0
            },
            "sci_algo": {
              "score": 28.57,
              "se": 0.0
            },
            "visual_coding": {
              "score": 15.38,
              "se": 0.0
            },
            "compilers_fv": {
              "score": 16.67,
              "se": 0.0
            },
            "embodied_plan": {
              "score": 50.0,
              "se": 0.0
            }
          }
        },
        "sub": {
          "score": 55.6,
          "pillars": {
            "systems_eng": {
              "score": 76.94,
              "se": 0.0
            },
            "formal_math": {
              "score": 0.0,
              "se": 0.0
            },
            "sci_algo": {
              "score": 79.19,
              "se": 0.0
            },
            "visual_coding": {
              "score": 51.5,
              "se": 0.0
            },
            "compilers_fv": {
              "score": 54.63,
              "se": 0.0
            },
            "embodied_plan": {
              "score": 78.26,
              "se": 0.0
            }
          }
        },
        "weighted": {
          "score": 10.15,
          "pillars": {
            "systems_eng": {
              "score": 15.43,
              "se": 0.0
            },
            "formal_math": {
              "score": 0.0,
              "se": 0.0
            },
            "sci_algo": {
              "score": 8.05,
              "se": 0.0
            },
            "visual_coding": {
              "score": 5.91,
              "se": 0.0
            },
            "compilers_fv": {
              "score": 5.04,
              "se": 0.0
            },
            "embodied_plan": {
              "score": 33.5,
              "se": 0.0
            }
          }
        },
        "irt": {
          "score": 9.24,
          "pillars": {
            "systems_eng": {
              "score": 11.95,
              "se": 4.12
            },
            "formal_math": {
              "score": 6.47,
              "se": 2.71
            },
            "sci_algo": {
              "score": 10.51,
              "se": 3.88
            },
            "visual_coding": {
              "score": 7.39,
              "se": 2.94
            },
            "compilers_fv": {
              "score": 8.95,
              "se": 3.73
            },
            "embodied_plan": {
              "score": 8.88,
              "se": 3.85
            }
          },
          "elo": 1037,
          "elo_se": 71,
          "theta": -2.313
        }
      }
    },
    {
      "id": "qwen4-35b-a3b",
      "name": "Qwen4-35B-A3B",
      "lines": [
        "Qwen4-35B",
        "A3B"
      ],
      "brand": {
        "family": "Alibaba Qwen",
        "code": "Q",
        "color": "#F97316",
        "darkColor": "#FB842D"
      },
      "avg_dur_min": 176.4,
      "refused_count": 0,
      "metrics": {
        "pass": {
          "score": 22.28,
          "pillars": {
            "systems_eng": {
              "score": 5.56,
              "se": 0.0
            },
            "formal_math": {
              "score": 5.0,
              "se": 0.0
            },
            "sci_algo": {
              "score": 35.71,
              "se": 0.0
            },
            "visual_coding": {
              "score": 23.08,
              "se": 0.0
            },
            "compilers_fv": {
              "score": 0.0,
              "se": 0.0
            },
            "embodied_plan": {
              "score": 100.0,
              "se": 0.0
            }
          }
        },
        "sub": {
          "score": 48.35,
          "pillars": {
            "systems_eng": {
              "score": 50.65,
              "se": 0.0
            },
            "formal_math": {
              "score": 5.0,
              "se": 0.0
            },
            "sci_algo": {
              "score": 67.8,
              "se": 0.0
            },
            "visual_coding": {
              "score": 60.36,
              "se": 0.0
            },
            "compilers_fv": {
              "score": 28.59,
              "se": 0.0
            },
            "embodied_plan": {
              "score": 100.0,
              "se": 0.0
            }
          }
        },
        "weighted": {
          "score": 13.2,
          "pillars": {
            "systems_eng": {
              "score": 0.93,
              "se": 0.0
            },
            "formal_math": {
              "score": 1.19,
              "se": 0.0
            },
            "sci_algo": {
              "score": 9.92,
              "se": 0.0
            },
            "visual_coding": {
              "score": 6.29,
              "se": 0.0
            },
            "compilers_fv": {
              "score": 0.0,
              "se": 0.0
            },
            "embodied_plan": {
              "score": 100.0,
              "se": 0.0
            }
          }
        },
        "irt": {
          "score": 7.06,
          "pillars": {
            "systems_eng": {
              "score": 4.8,
              "se": 1.92
            },
            "formal_math": {
              "score": 6.42,
              "se": 2.69
            },
            "sci_algo": {
              "score": 10.44,
              "se": 3.86
            },
            "visual_coding": {
              "score": 7.34,
              "se": 2.92
            },
            "compilers_fv": {
              "score": 5.97,
              "se": 2.62
            },
            "embodied_plan": {
              "score": 8.8,
              "se": 3.82
            }
          },
          "elo": 985,
          "elo_se": 74,
          "theta": -2.573
        }
      }
    },
    {
      "id": "doubao-seed-2-2-turbo",
      "name": "Doubao Seed 2.2 Turbo",
      "lines": [
        "Doubao Seed",
        "2.2 Turbo"
      ],
      "brand": {
        "family": "ByteDance Seed",
        "code": "DS",
        "color": "#00B4D8",
        "darkColor": "#22D3EE"
      },
      "avg_dur_min": 140.1,
      "refused_count": 0,
      "metrics": {
        "pass": {
          "score": 20.71,
          "pillars": {
            "systems_eng": {
              "score": 5.56,
              "se": 0.0
            },
            "formal_math": {
              "score": 60.0,
              "se": 0.0
            },
            "sci_algo": {
              "score": 21.43,
              "se": 0.0
            },
            "visual_coding": {
              "score": 23.08,
              "se": 0.0
            },
            "compilers_fv": {
              "score": 0.0,
              "se": 0.0
            },
            "embodied_plan": {
              "score": 0.0,
              "se": 0.0
            }
          }
        },
        "sub": {
          "score": 57.52,
          "pillars": {
            "systems_eng": {
              "score": 57.49,
              "se": 0.0
            },
            "formal_math": {
              "score": 60.0,
              "se": 0.0
            },
            "sci_algo": {
              "score": 65.52,
              "se": 0.0
            },
            "visual_coding": {
              "score": 61.47,
              "se": 0.0
            },
            "compilers_fv": {
              "score": 41.9,
              "se": 0.0
            },
            "embodied_plan": {
              "score": 51.09,
              "se": 0.0
            }
          }
        },
        "weighted": {
          "score": 14.23,
          "pillars": {
            "systems_eng": {
              "score": 0.93,
              "se": 0.0
            },
            "formal_math": {
              "score": 58.92,
              "se": 0.0
            },
            "sci_algo": {
              "score": 6.28,
              "se": 0.0
            },
            "visual_coding": {
              "score": 7.24,
              "se": 0.0
            },
            "compilers_fv": {
              "score": 0.0,
              "se": 0.0
            },
            "embodied_plan": {
              "score": 0.0,
              "se": 0.0
            }
          }
        },
        "irt": {
          "score": 17.92,
          "pillars": {
            "systems_eng": {
              "score": 8.12,
              "se": 3.01
            },
            "formal_math": {
              "score": 45.97,
              "se": 9.79
            },
            "sci_algo": {
              "score": 12.72,
              "se": 4.54
            },
            "visual_coding": {
              "score": 12.59,
              "se": 4.61
            },
            "compilers_fv": {
              "score": 11.36,
              "se": 4.56
            },
            "embodied_plan": {
              "score": 11.52,
              "se": 4.85
            }
          },
          "elo": 1151,
          "elo_se": 65,
          "theta": -1.743
        }
      }
    },
    {
      "id": "glm-5-3-flash",
      "name": "GLM-5.3 Flash",
      "lines": [
        "GLM-5.3",
        "Flash"
      ],
      "brand": {
        "family": "Zhipu GLM",
        "code": "Z",
        "color": "#0D8FA6",
        "darkColor": "#19A4BC"
      },
      "avg_dur_min": 228.2,
      "refused_count": 0,
      "metrics": {
        "pass": {
          "score": 18.2,
          "pillars": {
            "systems_eng": {
              "score": 16.67,
              "se": 0.0
            },
            "formal_math": {
              "score": 5.0,
              "se": 0.0
            },
            "sci_algo": {
              "score": 14.29,
              "se": 0.0
            },
            "visual_coding": {
              "score": 23.08,
              "se": 0.0
            },
            "compilers_fv": {
              "score": 16.67,
              "se": 0.0
            },
            "embodied_plan": {
              "score": 50.0,
              "se": 0.0
            }
          }
        },
        "sub": {
          "score": 51.73,
          "pillars": {
            "systems_eng": {
              "score": 68.32,
              "se": 0.0
            },
            "formal_math": {
              "score": 5.0,
              "se": 0.0
            },
            "sci_algo": {
              "score": 57.77,
              "se": 0.0
            },
            "visual_coding": {
              "score": 56.97,
              "se": 0.0
            },
            "compilers_fv": {
              "score": 50.12,
              "se": 0.0
            },
            "embodied_plan": {
              "score": 86.96,
              "se": 0.0
            }
          }
        },
        "weighted": {
          "score": 7.45,
          "pillars": {
            "systems_eng": {
              "score": 5.22,
              "se": 0.0
            },
            "formal_math": {
              "score": 2.89,
              "se": 0.0
            },
            "sci_algo": {
              "score": 2.95,
              "se": 0.0
            },
            "visual_coding": {
              "score": 7.24,
              "se": 0.0
            },
            "compilers_fv": {
              "score": 5.04,
              "se": 0.0
            },
            "embodied_plan": {
              "score": 33.5,
              "se": 0.0
            }
          }
        },
        "irt": {
          "score": 6.14,
          "pillars": {
            "systems_eng": {
              "score": 6.07,
              "se": 2.35
            },
            "formal_math": {
              "score": 5.77,
              "se": 2.45
            },
            "sci_algo": {
              "score": 5.87,
              "se": 2.36
            },
            "visual_coding": {
              "score": 6.66,
              "se": 2.68
            },
            "compilers_fv": {
              "score": 6.52,
              "se": 2.83
            },
            "embodied_plan": {
              "score": 6.35,
              "se": 2.83
            }
          },
          "elo": 957,
          "elo_se": 76,
          "theta": -2.714
        }
      }
    },
    {
      "id": "hunyuan-4-1-flash",
      "name": "Hunyuan 4.1 Flash",
      "lines": [
        "Hunyuan 4.1",
        "Flash"
      ],
      "brand": {
        "family": "Tencent Hunyuan",
        "code": "H",
        "color": "#0052D9",
        "darkColor": "#266FE8"
      },
      "avg_dur_min": 276.1,
      "refused_count": 0,
      "metrics": {
        "pass": {
          "score": 14.97,
          "pillars": {
            "systems_eng": {
              "score": 11.11,
              "se": 0.0
            },
            "formal_math": {
              "score": 0.0,
              "se": 0.0
            },
            "sci_algo": {
              "score": 14.29,
              "se": 0.0
            },
            "visual_coding": {
              "score": 30.77,
              "se": 0.0
            },
            "compilers_fv": {
              "score": 0.0,
              "se": 0.0
            },
            "embodied_plan": {
              "score": 50.0,
              "se": 0.0
            }
          }
        },
        "sub": {
          "score": 41.44,
          "pillars": {
            "systems_eng": {
              "score": 47.38,
              "se": 0.0
            },
            "formal_math": {
              "score": 0.0,
              "se": 0.0
            },
            "sci_algo": {
              "score": 54.57,
              "se": 0.0
            },
            "visual_coding": {
              "score": 60.46,
              "se": 0.0
            },
            "compilers_fv": {
              "score": 25.81,
              "se": 0.0
            },
            "embodied_plan": {
              "score": 76.09,
              "se": 0.0
            }
          }
        },
        "weighted": {
          "score": 6.21,
          "pillars": {
            "systems_eng": {
              "score": 3.2,
              "se": 0.0
            },
            "formal_math": {
              "score": 0.0,
              "se": 0.0
            },
            "sci_algo": {
              "score": 2.34,
              "se": 0.0
            },
            "visual_coding": {
              "score": 10.92,
              "se": 0.0
            },
            "compilers_fv": {
              "score": 0.0,
              "se": 0.0
            },
            "embodied_plan": {
              "score": 33.5,
              "se": 0.0
            }
          }
        },
        "irt": {
          "score": 4.58,
          "pillars": {
            "systems_eng": {
              "score": 4.19,
              "se": 1.7
            },
            "formal_math": {
              "score": 3.71,
              "se": 1.65
            },
            "sci_algo": {
              "score": 4.74,
              "se": 1.95
            },
            "visual_coding": {
              "score": 6.4,
              "se": 2.58
            },
            "compilers_fv": {
              "score": 4.09,
              "se": 1.86
            },
            "embodied_plan": {
              "score": 4.88,
              "se": 2.21
            }
          },
          "elo": 896,
          "elo_se": 81,
          "theta": -3.022
        }
      }
    },
    {
      "id": "deepseek-v4-pro",
      "name": "DeepSeek V4-Pro",
      "lines": [
        "DeepSeek",
        "V4-Pro"
      ],
      "brand": {
        "family": "DeepSeek",
        "code": "D",
        "color": "#3B5BDB",
        "darkColor": "#4F6EF0"
      },
      "avg_dur_min": 236.4,
      "refused_count": 0,
      "metrics": {
        "pass": {
          "score": 13.07,
          "pillars": {
            "systems_eng": {
              "score": 16.67,
              "se": 0.0
            },
            "formal_math": {
              "score": 5.0,
              "se": 0.0
            },
            "sci_algo": {
              "score": 7.14,
              "se": 0.0
            },
            "visual_coding": {
              "score": 30.77,
              "se": 0.0
            },
            "compilers_fv": {
              "score": 16.67,
              "se": 0.0
            },
            "embodied_plan": {
              "score": 0.0,
              "se": 0.0
            }
          }
        },
        "sub": {
          "score": 43.47,
          "pillars": {
            "systems_eng": {
              "score": 56.75,
              "se": 0.0
            },
            "formal_math": {
              "score": 5.0,
              "se": 0.0
            },
            "sci_algo": {
              "score": 57.46,
              "se": 0.0
            },
            "visual_coding": {
              "score": 50.17,
              "se": 0.0
            },
            "compilers_fv": {
              "score": 56.02,
              "se": 0.0
            },
            "embodied_plan": {
              "score": 36.96,
              "se": 0.0
            }
          }
        },
        "weighted": {
          "score": 3.75,
          "pillars": {
            "systems_eng": {
              "score": 4.12,
              "se": 0.0
            },
            "formal_math": {
              "score": 0.5,
              "se": 0.0
            },
            "sci_algo": {
              "score": 1.17,
              "se": 0.0
            },
            "visual_coding": {
              "score": 12.02,
              "se": 0.0
            },
            "compilers_fv": {
              "score": 5.04,
              "se": 0.0
            },
            "embodied_plan": {
              "score": 0.0,
              "se": 0.0
            }
          }
        },
        "irt": {
          "score": 5.42,
          "pillars": {
            "systems_eng": {
              "score": 5.51,
              "se": 2.16
            },
            "formal_math": {
              "score": 5.15,
              "se": 2.21
            },
            "sci_algo": {
              "score": 4.44,
              "se": 1.84
            },
            "visual_coding": {
              "score": 7.14,
              "se": 2.85
            },
            "compilers_fv": {
              "score": 5.78,
              "se": 2.54
            },
            "embodied_plan": {
              "score": 4.51,
              "se": 2.05
            }
          },
          "elo": 927,
          "elo_se": 78,
          "theta": -2.863
        }
      }
    },
    {
      "id": "ernie-5-5-flash-preview",
      "name": "ERNIE 5.5 Flash Preview",
      "lines": [
        "ERNIE 5.5",
        "Flash Preview"
      ],
      "brand": {
        "family": "Baidu ERNIE",
        "code": "B",
        "color": "#0284C7",
        "darkColor": "#1498DA"
      },
      "avg_dur_min": 50.0,
      "refused_count": 1,
      "metrics": {
        "pass": {
          "score": 9.94,
          "pillars": {
            "systems_eng": {
              "score": 11.11,
              "se": 0.0
            },
            "formal_math": {
              "score": 5.0,
              "se": 0.0
            },
            "sci_algo": {
              "score": 21.43,
              "se": 0.0
            },
            "visual_coding": {
              "score": 15.38,
              "se": 0.0
            },
            "compilers_fv": {
              "score": 0.0,
              "se": 0.0
            },
            "embodied_plan": {
              "score": 0.0,
              "se": 0.0
            }
          }
        },
        "sub": {
          "score": 46.79,
          "pillars": {
            "systems_eng": {
              "score": 62.53,
              "se": 0.0
            },
            "formal_math": {
              "score": 5.0,
              "se": 0.0
            },
            "sci_algo": {
              "score": 64.38,
              "se": 0.0
            },
            "visual_coding": {
              "score": 51.12,
              "se": 0.0
            },
            "compilers_fv": {
              "score": 41.06,
              "se": 0.0
            },
            "embodied_plan": {
              "score": 59.78,
              "se": 0.0
            }
          }
        },
        "weighted": {
          "score": 2.69,
          "pillars": {
            "systems_eng": {
              "score": 1.74,
              "se": 0.0
            },
            "formal_math": {
              "score": 0.5,
              "se": 0.0
            },
            "sci_algo": {
              "score": 6.88,
              "se": 0.0
            },
            "visual_coding": {
              "score": 6.12,
              "se": 0.0
            },
            "compilers_fv": {
              "score": 0.0,
              "se": 0.0
            },
            "embodied_plan": {
              "score": 0.0,
              "se": 0.0
            }
          }
        },
        "irt": {
          "score": 3.98,
          "pillars": {
            "systems_eng": {
              "score": 3.72,
              "se": 1.53
            },
            "formal_math": {
              "score": 3.96,
              "se": 1.74
            },
            "sci_algo": {
              "score": 5.01,
              "se": 2.05
            },
            "visual_coding": {
              "score": 3.94,
              "se": 1.67
            },
            "compilers_fv": {
              "score": 3.52,
              "se": 1.62
            },
            "embodied_plan": {
              "score": 3.38,
              "se": 1.56
            }
          },
          "elo": 861,
          "elo_se": 85,
          "theta": -3.194
        }
      }
    },
    {
      "id": "hunyuan-4-flash",
      "name": "Hunyuan 4 Flash",
      "lines": [
        "Hunyuan 4",
        "Flash"
      ],
      "brand": {
        "family": "Tencent Hunyuan",
        "code": "H",
        "color": "#0052D9",
        "darkColor": "#266FE8"
      },
      "avg_dur_min": 273.0,
      "refused_count": 0,
      "metrics": {
        "pass": {
          "score": 6.37,
          "pillars": {
            "systems_eng": {
              "score": 11.11,
              "se": 0.0
            },
            "formal_math": {
              "score": 0.0,
              "se": 0.0
            },
            "sci_algo": {
              "score": 7.14,
              "se": 0.0
            },
            "visual_coding": {
              "score": 15.38,
              "se": 0.0
            },
            "compilers_fv": {
              "score": 0.0,
              "se": 0.0
            },
            "embodied_plan": {
              "score": 0.0,
              "se": 0.0
            }
          }
        },
        "sub": {
          "score": 37.83,
          "pillars": {
            "systems_eng": {
              "score": 58.92,
              "se": 0.0
            },
            "formal_math": {
              "score": 0.0,
              "se": 0.0
            },
            "sci_algo": {
              "score": 47.36,
              "se": 0.0
            },
            "visual_coding": {
              "score": 53.4,
              "se": 0.0
            },
            "compilers_fv": {
              "score": 31.13,
              "se": 0.0
            },
            "embodied_plan": {
              "score": 28.26,
              "se": 0.0
            }
          }
        },
        "weighted": {
          "score": 1.26,
          "pillars": {
            "systems_eng": {
              "score": 1.74,
              "se": 0.0
            },
            "formal_math": {
              "score": 0.0,
              "se": 0.0
            },
            "sci_algo": {
              "score": 2.39,
              "se": 0.0
            },
            "visual_coding": {
              "score": 2.61,
              "se": 0.0
            },
            "compilers_fv": {
              "score": 0.0,
              "se": 0.0
            },
            "embodied_plan": {
              "score": 0.0,
              "se": 0.0
            }
          }
        },
        "irt": {
          "score": 2.15,
          "pillars": {
            "systems_eng": {
              "score": 2.35,
              "se": 1.01
            },
            "formal_math": {
              "score": 1.89,
              "se": 0.88
            },
            "sci_algo": {
              "score": 2.14,
              "se": 0.95
            },
            "visual_coding": {
              "score": 2.44,
              "se": 1.07
            },
            "compilers_fv": {
              "score": 2.01,
              "se": 0.95
            },
            "embodied_plan": {
              "score": 1.93,
              "se": 0.91
            }
          },
          "elo": 736,
          "elo_se": 100,
          "theta": -3.821
        }
      }
    },
    {
      "id": "step-5",
      "name": "Step-5",
      "lines": [
        "Step-5",
        ""
      ],
      "brand": {
        "family": "StepFun",
        "code": "S",
        "color": "#4F46E5",
        "darkColor": "#6366F1"
      },
      "avg_dur_min": 223.3,
      "refused_count": 0,
      "metrics": {
        "pass": {
          "score": 4.85,
          "pillars": {
            "systems_eng": {
              "score": 5.56,
              "se": 0.0
            },
            "formal_math": {
              "score": 0.0,
              "se": 0.0
            },
            "sci_algo": {
              "score": 0.0,
              "se": 0.0
            },
            "visual_coding": {
              "score": 23.08,
              "se": 0.0
            },
            "compilers_fv": {
              "score": 0.0,
              "se": 0.0
            },
            "embodied_plan": {
              "score": 0.0,
              "se": 0.0
            }
          }
        },
        "sub": {
          "score": 40.77,
          "pillars": {
            "systems_eng": {
              "score": 58.49,
              "se": 0.0
            },
            "formal_math": {
              "score": 0.0,
              "se": 0.0
            },
            "sci_algo": {
              "score": 54.09,
              "se": 0.0
            },
            "visual_coding": {
              "score": 49.61,
              "se": 0.0
            },
            "compilers_fv": {
              "score": 32.18,
              "se": 0.0
            },
            "embodied_plan": {
              "score": 51.09,
              "se": 0.0
            }
          }
        },
        "weighted": {
          "score": 0.79,
          "pillars": {
            "systems_eng": {
              "score": 0.82,
              "se": 0.0
            },
            "formal_math": {
              "score": 0.0,
              "se": 0.0
            },
            "sci_algo": {
              "score": 0.0,
              "se": 0.0
            },
            "visual_coding": {
              "score": 3.88,
              "se": 0.0
            },
            "compilers_fv": {
              "score": 0.0,
              "se": 0.0
            },
            "embodied_plan": {
              "score": 0.0,
              "se": 0.0
            }
          }
        },
        "irt": {
          "score": 1.64,
          "pillars": {
            "systems_eng": {
              "score": 1.57,
              "se": 0.7
            },
            "formal_math": {
              "score": 1.48,
              "se": 0.7
            },
            "sci_algo": {
              "score": 1.39,
              "se": 0.64
            },
            "visual_coding": {
              "score": 2.4,
              "se": 1.05
            },
            "compilers_fv": {
              "score": 1.56,
              "se": 0.75
            },
            "embodied_plan": {
              "score": 1.51,
              "se": 0.72
            }
          },
          "elo": 682,
          "elo_se": 108,
          "theta": -4.089
        }
      }
    }
  ]
};
