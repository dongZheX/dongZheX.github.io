/**
 * Public Aggregated LLM Evaluation Index (AA-Index)
 * Strictly aggregate capability scores only — zero task metadata, prompts, or traces.
 */
window.EVAL_LEADERBOARD_DATA = {
  "updated_at": "2026-12-31",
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
          "score": 66.64,
          "pillars": {
            "systems_eng": {
              "score": 46.55,
              "se": 0.0
            },
            "formal_math": {
              "score": 49.23,
              "se": 0.0
            },
            "sci_algo": {
              "score": 65.13,
              "se": 0.0
            },
            "visual_coding": {
              "score": 76.22,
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
          "score": 86.76,
          "pillars": {
            "systems_eng": {
              "score": 83.75,
              "se": 5.69
            },
            "formal_math": {
              "score": 88.81,
              "se": 3.74
            },
            "sci_algo": {
              "score": 86.56,
              "se": 4.93
            },
            "visual_coding": {
              "score": 87.53,
              "se": 4.74
            },
            "compilers_fv": {
              "score": 88.6,
              "se": 4.76
            },
            "embodied_plan": {
              "score": 87.17,
              "se": 5.57
            }
          },
          "elo": 1881,
          "elo_se": 70,
          "theta": 1.907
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
          "score": 70.89,
          "pillars": {
            "systems_eng": {
              "score": 84.85,
              "se": 0.0
            },
            "formal_math": {
              "score": 36.46,
              "se": 0.0
            },
            "sci_algo": {
              "score": 96.76,
              "se": 0.0
            },
            "visual_coding": {
              "score": 41.75,
              "se": 0.0
            },
            "compilers_fv": {
              "score": 72.52,
              "se": 0.0
            },
            "embodied_plan": {
              "score": 100.0,
              "se": 0.0
            }
          }
        },
        "irt": {
          "score": 85.84,
          "pillars": {
            "systems_eng": {
              "score": 90.67,
              "se": 3.64
            },
            "formal_math": {
              "score": 84.84,
              "se": 4.82
            },
            "sci_algo": {
              "score": 89.45,
              "se": 4.04
            },
            "visual_coding": {
              "score": 75.62,
              "se": 7.75
            },
            "compilers_fv": {
              "score": 84.89,
              "se": 5.97
            },
            "embodied_plan": {
              "score": 85.78,
              "se": 6.07
            }
          },
          "elo": 1857,
          "elo_se": 69,
          "theta": 1.787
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
          "score": 47.83,
          "pillars": {
            "systems_eng": {
              "score": 45.83,
              "se": 0.0
            },
            "formal_math": {
              "score": 17.33,
              "se": 0.0
            },
            "sci_algo": {
              "score": 38.93,
              "se": 0.0
            },
            "visual_coding": {
              "score": 30.67,
              "se": 0.0
            },
            "compilers_fv": {
              "score": 94.16,
              "se": 0.0
            },
            "embodied_plan": {
              "score": 100.0,
              "se": 0.0
            }
          }
        },
        "irt": {
          "score": 67.65,
          "pillars": {
            "systems_eng": {
              "score": 73.16,
              "se": 7.96
            },
            "formal_math": {
              "score": 63.33,
              "se": 8.87
            },
            "sci_algo": {
              "score": 66.58,
              "se": 9.16
            },
            "visual_coding": {
              "score": 63.72,
              "se": 9.55
            },
            "compilers_fv": {
              "score": 69.75,
              "se": 9.46
            },
            "embodied_plan": {
              "score": 67.85,
              "se": 10.77
            }
          },
          "elo": 1644,
          "elo_se": 63,
          "theta": 0.718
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
          "score": 38.49,
          "pillars": {
            "systems_eng": {
              "score": 35.57,
              "se": 0.0
            },
            "formal_math": {
              "score": 4.28,
              "se": 0.0
            },
            "sci_algo": {
              "score": 37.06,
              "se": 0.0
            },
            "visual_coding": {
              "score": 22.45,
              "se": 0.0
            },
            "compilers_fv": {
              "score": 72.52,
              "se": 0.0
            },
            "embodied_plan": {
              "score": 100.0,
              "se": 0.0
            }
          }
        },
        "irt": {
          "score": 46.57,
          "pillars": {
            "systems_eng": {
              "score": 46.42,
              "se": 9.53
            },
            "formal_math": {
              "score": 39.52,
              "se": 9.51
            },
            "sci_algo": {
              "score": 52.92,
              "se": 10.16
            },
            "visual_coding": {
              "score": 41.54,
              "se": 9.87
            },
            "compilers_fv": {
              "score": 54.12,
              "se": 10.92
            },
            "embodied_plan": {
              "score": 48.13,
              "se": 12.19
            }
          },
          "elo": 1473,
          "elo_se": 61,
          "theta": -0.134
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
          "score": 34.01,
          "pillars": {
            "systems_eng": {
              "score": 19.84,
              "se": 0.0
            },
            "formal_math": {
              "score": 11.7,
              "se": 0.0
            },
            "sci_algo": {
              "score": 30.0,
              "se": 0.0
            },
            "visual_coding": {
              "score": 35.81,
              "se": 0.0
            },
            "compilers_fv": {
              "score": 49.48,
              "se": 0.0
            },
            "embodied_plan": {
              "score": 100.0,
              "se": 0.0
            }
          }
        },
        "irt": {
          "score": 44.19,
          "pillars": {
            "systems_eng": {
              "score": 41.52,
              "se": 9.24
            },
            "formal_math": {
              "score": 41.93,
              "se": 9.64
            },
            "sci_algo": {
              "score": 47.27,
              "se": 10.12
            },
            "visual_coding": {
              "score": 44.11,
              "se": 10.03
            },
            "compilers_fv": {
              "score": 47.55,
              "se": 10.93
            },
            "embodied_plan": {
              "score": 45.96,
              "se": 12.11
            }
          },
          "elo": 1455,
          "elo_se": 60,
          "theta": -0.225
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
          "score": 33.48,
          "pillars": {
            "systems_eng": {
              "score": 35.31,
              "se": 0.0
            },
            "formal_math": {
              "score": 4.28,
              "se": 0.0
            },
            "sci_algo": {
              "score": 24.46,
              "se": 0.0
            },
            "visual_coding": {
              "score": 12.09,
              "se": 0.0
            },
            "compilers_fv": {
              "score": 63.14,
              "se": 0.0
            },
            "embodied_plan": {
              "score": 100.0,
              "se": 0.0
            }
          }
        },
        "irt": {
          "score": 37.84,
          "pillars": {
            "systems_eng": {
              "score": 37.76,
              "se": 8.91
            },
            "formal_math": {
              "score": 34.1,
              "se": 9.04
            },
            "sci_algo": {
              "score": 42.83,
              "se": 9.91
            },
            "visual_coding": {
              "score": 32.13,
              "se": 8.87
            },
            "compilers_fv": {
              "score": 42.38,
              "se": 10.68
            },
            "embodied_plan": {
              "score": 39.65,
              "se": 11.62
            }
          },
          "elo": 1400,
          "elo_se": 60,
          "theta": -0.498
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
          "score": 31.63,
          "pillars": {
            "systems_eng": {
              "score": 24.0,
              "se": 0.0
            },
            "formal_math": {
              "score": 4.28,
              "se": 0.0
            },
            "sci_algo": {
              "score": 10.87,
              "se": 0.0
            },
            "visual_coding": {
              "score": 45.86,
              "se": 0.0
            },
            "compilers_fv": {
              "score": 49.48,
              "se": 0.0
            },
            "embodied_plan": {
              "score": 100.0,
              "se": 0.0
            }
          }
        },
        "irt": {
          "score": 37.33,
          "pillars": {
            "systems_eng": {
              "score": 34.45,
              "se": 8.54
            },
            "formal_math": {
              "score": 34.1,
              "se": 9.04
            },
            "sci_algo": {
              "score": 31.5,
              "se": 8.68
            },
            "visual_coding": {
              "score": 47.84,
              "se": 10.17
            },
            "compilers_fv": {
              "score": 42.38,
              "se": 10.68
            },
            "embodied_plan": {
              "score": 39.65,
              "se": 11.62
            }
          },
          "elo": 1400,
          "elo_se": 60,
          "theta": -0.498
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
          "score": 24.94,
          "pillars": {
            "systems_eng": {
              "score": 13.35,
              "se": 0.0
            },
            "formal_math": {
              "score": 4.28,
              "se": 0.0
            },
            "sci_algo": {
              "score": 10.62,
              "se": 0.0
            },
            "visual_coding": {
              "score": 32.24,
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
        "irt": {
          "score": 25.93,
          "pillars": {
            "systems_eng": {
              "score": 24.99,
              "se": 7.09
            },
            "formal_math": {
              "score": 26.49,
              "se": 7.98
            },
            "sci_algo": {
              "score": 21.55,
              "se": 6.79
            },
            "visual_coding": {
              "score": 31.43,
              "se": 8.77
            },
            "compilers_fv": {
              "score": 24.75,
              "se": 8.19
            },
            "embodied_plan": {
              "score": 28.22,
              "se": 9.76
            }
          },
          "elo": 1291,
          "elo_se": 61,
          "theta": -1.047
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
          "score": 17.26,
          "pillars": {
            "systems_eng": {
              "score": 29.71,
              "se": 0.0
            },
            "formal_math": {
              "score": 2.9,
              "se": 0.0
            },
            "sci_algo": {
              "score": 8.16,
              "se": 0.0
            },
            "visual_coding": {
              "score": 18.5,
              "se": 0.0
            },
            "compilers_fv": {
              "score": 16.15,
              "se": 0.0
            },
            "embodied_plan": {
              "score": 30.71,
              "se": 0.0
            }
          }
        },
        "irt": {
          "score": 28.6,
          "pillars": {
            "systems_eng": {
              "score": 38.35,
              "se": 8.97
            },
            "formal_math": {
              "score": 24.48,
              "se": 7.61
            },
            "sci_algo": {
              "score": 22.58,
              "se": 7.02
            },
            "visual_coding": {
              "score": 29.23,
              "se": 8.43
            },
            "compilers_fv": {
              "score": 26.11,
              "se": 8.47
            },
            "embodied_plan": {
              "score": 25.37,
              "se": 9.1
            }
          },
          "elo": 1309,
          "elo_se": 61,
          "theta": -0.955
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
          "score": 19.36,
          "pillars": {
            "systems_eng": {
              "score": 13.35,
              "se": 0.0
            },
            "formal_math": {
              "score": 1.25,
              "se": 0.0
            },
            "sci_algo": {
              "score": 13.75,
              "se": 0.0
            },
            "visual_coding": {
              "score": 16.56,
              "se": 0.0
            },
            "compilers_fv": {
              "score": 6.78,
              "se": 0.0
            },
            "embodied_plan": {
              "score": 100.0,
              "se": 0.0
            }
          }
        },
        "irt": {
          "score": 22.53,
          "pillars": {
            "systems_eng": {
              "score": 23.03,
              "se": 6.71
            },
            "formal_math": {
              "score": 18.34,
              "se": 6.28
            },
            "sci_algo": {
              "score": 25.14,
              "se": 7.56
            },
            "visual_coding": {
              "score": 25.51,
              "se": 7.77
            },
            "compilers_fv": {
              "score": 18.95,
              "se": 6.81
            },
            "embodied_plan": {
              "score": 24.83,
              "se": 8.97
            }
          },
          "elo": 1253,
          "elo_se": 62,
          "theta": -1.235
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
          "score": 22.66,
          "pillars": {
            "systems_eng": {
              "score": 7.73,
              "se": 0.0
            },
            "formal_math": {
              "score": 4.24,
              "se": 0.0
            },
            "sci_algo": {
              "score": 9.02,
              "se": 0.0
            },
            "visual_coding": {
              "score": 37.41,
              "se": 0.0
            },
            "compilers_fv": {
              "score": 22.0,
              "se": 0.0
            },
            "embodied_plan": {
              "score": 100.0,
              "se": 0.0
            }
          }
        },
        "irt": {
          "score": 19.03,
          "pillars": {
            "systems_eng": {
              "score": 14.71,
              "se": 4.85
            },
            "formal_math": {
              "score": 18.95,
              "se": 6.43
            },
            "sci_algo": {
              "score": 17.66,
              "se": 5.87
            },
            "visual_coding": {
              "score": 23.13,
              "se": 7.29
            },
            "compilers_fv": {
              "score": 22.91,
              "se": 7.78
            },
            "embodied_plan": {
              "score": 21.66,
              "se": 8.14
            }
          },
          "elo": 1214,
          "elo_se": 63,
          "theta": -1.428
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
          "score": 21.77,
          "pillars": {
            "systems_eng": {
              "score": 11.98,
              "se": 0.0
            },
            "formal_math": {
              "score": 7.68,
              "se": 0.0
            },
            "sci_algo": {
              "score": 16.3,
              "se": 0.0
            },
            "visual_coding": {
              "score": 18.61,
              "se": 0.0
            },
            "compilers_fv": {
              "score": 12.62,
              "se": 0.0
            },
            "embodied_plan": {
              "score": 100.0,
              "se": 0.0
            }
          }
        },
        "irt": {
          "score": 19.66,
          "pillars": {
            "systems_eng": {
              "score": 18.81,
              "se": 5.83
            },
            "formal_math": {
              "score": 24.81,
              "se": 7.67
            },
            "sci_algo": {
              "score": 17.66,
              "se": 5.87
            },
            "visual_coding": {
              "score": 15.28,
              "se": 5.39
            },
            "compilers_fv": {
              "score": 19.65,
              "se": 6.99
            },
            "embodied_plan": {
              "score": 21.66,
              "se": 8.14
            }
          },
          "elo": 1214,
          "elo_se": 63,
          "theta": -1.428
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
          "score": 15.79,
          "pillars": {
            "systems_eng": {
              "score": 14.8,
              "se": 0.0
            },
            "formal_math": {
              "score": 7.01,
              "se": 0.0
            },
            "sci_algo": {
              "score": 6.65,
              "se": 0.0
            },
            "visual_coding": {
              "score": 29.9,
              "se": 0.0
            },
            "compilers_fv": {
              "score": 16.15,
              "se": 0.0
            },
            "embodied_plan": {
              "score": 30.71,
              "se": 0.0
            }
          }
        },
        "irt": {
          "score": 21.1,
          "pillars": {
            "systems_eng": {
              "score": 22.07,
              "se": 6.52
            },
            "formal_math": {
              "score": 22.92,
              "se": 7.31
            },
            "sci_algo": {
              "score": 18.6,
              "se": 6.1
            },
            "visual_coding": {
              "score": 21.35,
              "se": 6.91
            },
            "compilers_fv": {
              "score": 20.88,
              "se": 7.3
            },
            "embodied_plan": {
              "score": 19.38,
              "se": 7.48
            }
          },
          "elo": 1234,
          "elo_se": 62,
          "theta": -1.331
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
          "score": 18.3,
          "pillars": {
            "systems_eng": {
              "score": 14.62,
              "se": 0.0
            },
            "formal_math": {
              "score": 7.14,
              "se": 0.0
            },
            "sci_algo": {
              "score": 7.05,
              "se": 0.0
            },
            "visual_coding": {
              "score": 8.33,
              "se": 0.0
            },
            "compilers_fv": {
              "score": 5.84,
              "se": 0.0
            },
            "embodied_plan": {
              "score": 100.0,
              "se": 0.0
            }
          }
        },
        "irt": {
          "score": 16.56,
          "pillars": {
            "systems_eng": {
              "score": 19.26,
              "se": 5.93
            },
            "formal_math": {
              "score": 14.5,
              "se": 5.28
            },
            "sci_algo": {
              "score": 15.85,
              "se": 5.4
            },
            "visual_coding": {
              "score": 15.74,
              "se": 5.52
            },
            "compilers_fv": {
              "score": 14.62,
              "se": 5.59
            },
            "embodied_plan": {
              "score": 18.72,
              "se": 7.28
            }
          },
          "elo": 1174,
          "elo_se": 64,
          "theta": -1.628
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
          "score": 15.36,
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
              "score": 14.11,
              "se": 0.0
            },
            "visual_coding": {
              "score": 6.15,
              "se": 0.0
            },
            "compilers_fv": {
              "score": 38.26,
              "se": 0.0
            },
            "embodied_plan": {
              "score": 30.71,
              "se": 0.0
            }
          }
        },
        "irt": {
          "score": 17.91,
          "pillars": {
            "systems_eng": {
              "score": 17.94,
              "se": 5.63
            },
            "formal_math": {
              "score": 15.43,
              "se": 5.54
            },
            "sci_algo": {
              "score": 21.77,
              "se": 6.84
            },
            "visual_coding": {
              "score": 14.41,
              "se": 5.15
            },
            "compilers_fv": {
              "score": 21.58,
              "se": 7.47
            },
            "embodied_plan": {
              "score": 16.73,
              "se": 6.66
            }
          },
          "elo": 1195,
          "elo_se": 63,
          "theta": -1.527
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
      "avg_dur_min": 185.3,
      "refused_count": 0,
      "metrics": {
        "pass": {
          "score": 32.2,
          "pillars": {
            "systems_eng": {
              "score": 38.89,
              "se": 0.0
            },
            "formal_math": {
              "score": 25.0,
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
          "score": 70.4,
          "pillars": {
            "systems_eng": {
              "score": 83.57,
              "se": 0.0
            },
            "formal_math": {
              "score": 25.0,
              "se": 0.0
            },
            "sci_algo": {
              "score": 81.72,
              "se": 0.0
            },
            "visual_coding": {
              "score": 67.83,
              "se": 0.0
            },
            "compilers_fv": {
              "score": 85.65,
              "se": 0.0
            },
            "embodied_plan": {
              "score": 93.48,
              "se": 0.0
            }
          }
        },
        "weighted": {
          "score": 14.5,
          "pillars": {
            "systems_eng": {
              "score": 18.26,
              "se": 0.0
            },
            "formal_math": {
              "score": 10.05,
              "se": 0.0
            },
            "sci_algo": {
              "score": 9.85,
              "se": 0.0
            },
            "visual_coding": {
              "score": 7.62,
              "se": 0.0
            },
            "compilers_fv": {
              "score": 16.15,
              "se": 0.0
            },
            "embodied_plan": {
              "score": 30.71,
              "se": 0.0
            }
          }
        },
        "irt": {
          "score": 19.82,
          "pillars": {
            "systems_eng": {
              "score": 21.12,
              "se": 6.33
            },
            "formal_math": {
              "score": 24.81,
              "se": 7.67
            },
            "sci_algo": {
              "score": 15.41,
              "se": 5.28
            },
            "visual_coding": {
              "score": 17.65,
              "se": 6.02
            },
            "compilers_fv": {
              "score": 19.65,
              "se": 6.99
            },
            "embodied_plan": {
              "score": 18.03,
              "se": 7.07
            }
          },
          "elo": 1214,
          "elo_se": 63,
          "theta": -1.428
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
          "score": 8.44,
          "pillars": {
            "systems_eng": {
              "score": 11.9,
              "se": 0.0
            },
            "formal_math": {
              "score": 0.5,
              "se": 0.0
            },
            "sci_algo": {
              "score": 5.78,
              "se": 0.0
            },
            "visual_coding": {
              "score": 8.33,
              "se": 0.0
            },
            "compilers_fv": {
              "score": 0.0,
              "se": 0.0
            },
            "embodied_plan": {
              "score": 30.71,
              "se": 0.0
            }
          }
        },
        "irt": {
          "score": 10.42,
          "pillars": {
            "systems_eng": {
              "score": 12.94,
              "se": 4.39
            },
            "formal_math": {
              "score": 8.55,
              "se": 3.43
            },
            "sci_algo": {
              "score": 9.97,
              "se": 3.7
            },
            "visual_coding": {
              "score": 11.29,
              "se": 4.23
            },
            "compilers_fv": {
              "score": 8.18,
              "se": 3.45
            },
            "embodied_plan": {
              "score": 10.03,
              "se": 4.3
            }
          },
          "elo": 1065,
          "elo_se": 69,
          "theta": -2.174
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
          "score": 9.92,
          "pillars": {
            "systems_eng": {
              "score": 15.01,
              "se": 0.0
            },
            "formal_math": {
              "score": 0.0,
              "se": 0.0
            },
            "sci_algo": {
              "score": 8.53,
              "se": 0.0
            },
            "visual_coding": {
              "score": 5.74,
              "se": 0.0
            },
            "compilers_fv": {
              "score": 5.84,
              "se": 0.0
            },
            "embodied_plan": {
              "score": 30.71,
              "se": 0.0
            }
          }
        },
        "irt": {
          "score": 9.4,
          "pillars": {
            "systems_eng": {
              "score": 12.13,
              "se": 4.18
            },
            "formal_math": {
              "score": 6.53,
              "se": 2.72
            },
            "sci_algo": {
              "score": 10.79,
              "se": 3.95
            },
            "visual_coding": {
              "score": 7.51,
              "se": 2.98
            },
            "compilers_fv": {
              "score": 9.03,
              "se": 3.76
            },
            "embodied_plan": {
              "score": 9.08,
              "se": 3.93
            }
          },
          "elo": 1041,
          "elo_se": 70,
          "theta": -2.295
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
          "score": 13.3,
          "pillars": {
            "systems_eng": {
              "score": 0.92,
              "se": 0.0
            },
            "formal_math": {
              "score": 1.38,
              "se": 0.0
            },
            "sci_algo": {
              "score": 10.37,
              "se": 0.0
            },
            "visual_coding": {
              "score": 6.15,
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
          "score": 7.2,
          "pillars": {
            "systems_eng": {
              "score": 4.88,
              "se": 1.95
            },
            "formal_math": {
              "score": 6.49,
              "se": 2.71
            },
            "sci_algo": {
              "score": 10.73,
              "se": 3.94
            },
            "visual_coding": {
              "score": 7.46,
              "se": 2.96
            },
            "compilers_fv": {
              "score": 6.05,
              "se": 2.65
            },
            "embodied_plan": {
              "score": 9.02,
              "se": 3.91
            }
          },
          "elo": 989,
          "elo_se": 74,
          "theta": -2.554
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
          "score": 14.13,
          "pillars": {
            "systems_eng": {
              "score": 0.92,
              "se": 0.0
            },
            "formal_math": {
              "score": 58.53,
              "se": 0.0
            },
            "sci_algo": {
              "score": 6.28,
              "se": 0.0
            },
            "visual_coding": {
              "score": 7.06,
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
          "score": 17.98,
          "pillars": {
            "systems_eng": {
              "score": 8.22,
              "se": 3.04
            },
            "formal_math": {
              "score": 45.68,
              "se": 9.76
            },
            "sci_algo": {
              "score": 12.98,
              "se": 4.6
            },
            "visual_coding": {
              "score": 12.73,
              "se": 4.66
            },
            "compilers_fv": {
              "score": 11.4,
              "se": 4.57
            },
            "embodied_plan": {
              "score": 11.73,
              "se": 4.93
            }
          },
          "elo": 1154,
          "elo_se": 65,
          "theta": -1.731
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
          "score": 7.21,
          "pillars": {
            "systems_eng": {
              "score": 5.43,
              "se": 0.0
            },
            "formal_math": {
              "score": 2.36,
              "se": 0.0
            },
            "sci_algo": {
              "score": 3.03,
              "se": 0.0
            },
            "visual_coding": {
              "score": 7.06,
              "se": 0.0
            },
            "compilers_fv": {
              "score": 5.84,
              "se": 0.0
            },
            "embodied_plan": {
              "score": 30.71,
              "se": 0.0
            }
          }
        },
        "irt": {
          "score": 6.27,
          "pillars": {
            "systems_eng": {
              "score": 6.17,
              "se": 2.39
            },
            "formal_math": {
              "score": 5.84,
              "se": 2.47
            },
            "sci_algo": {
              "score": 6.07,
              "se": 2.42
            },
            "visual_coding": {
              "score": 6.78,
              "se": 2.72
            },
            "compilers_fv": {
              "score": 6.62,
              "se": 2.86
            },
            "embodied_plan": {
              "score": 6.51,
              "se": 2.9
            }
          },
          "elo": 961,
          "elo_se": 76,
          "theta": -2.693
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
          "score": 6.01,
          "pillars": {
            "systems_eng": {
              "score": 3.12,
              "se": 0.0
            },
            "formal_math": {
              "score": 0.0,
              "se": 0.0
            },
            "sci_algo": {
              "score": 2.54,
              "se": 0.0
            },
            "visual_coding": {
              "score": 11.33,
              "se": 0.0
            },
            "compilers_fv": {
              "score": 0.0,
              "se": 0.0
            },
            "embodied_plan": {
              "score": 30.71,
              "se": 0.0
            }
          }
        },
        "irt": {
          "score": 4.68,
          "pillars": {
            "systems_eng": {
              "score": 4.27,
              "se": 1.73
            },
            "formal_math": {
              "score": 3.77,
              "se": 1.67
            },
            "sci_algo": {
              "score": 4.91,
              "se": 2.01
            },
            "visual_coding": {
              "score": 6.52,
              "se": 2.63
            },
            "compilers_fv": {
              "score": 4.16,
              "se": 1.89
            },
            "embodied_plan": {
              "score": 5.0,
              "se": 2.27
            }
          },
          "elo": 900,
          "elo_se": 81,
          "theta": -3.0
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
          "score": 3.79,
          "pillars": {
            "systems_eng": {
              "score": 4.04,
              "se": 0.0
            },
            "formal_math": {
              "score": 0.5,
              "se": 0.0
            },
            "sci_algo": {
              "score": 1.27,
              "se": 0.0
            },
            "visual_coding": {
              "score": 11.68,
              "se": 0.0
            },
            "compilers_fv": {
              "score": 5.84,
              "se": 0.0
            },
            "embodied_plan": {
              "score": 0.0,
              "se": 0.0
            }
          }
        },
        "irt": {
          "score": 5.53,
          "pillars": {
            "systems_eng": {
              "score": 5.61,
              "se": 2.2
            },
            "formal_math": {
              "score": 5.21,
              "se": 2.23
            },
            "sci_algo": {
              "score": 4.6,
              "se": 1.9
            },
            "visual_coding": {
              "score": 7.27,
              "se": 2.9
            },
            "compilers_fv": {
              "score": 5.87,
              "se": 2.57
            },
            "embodied_plan": {
              "score": 4.62,
              "se": 2.1
            }
          },
          "elo": 932,
          "elo_se": 78,
          "theta": -2.842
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
          "score": 2.66,
          "pillars": {
            "systems_eng": {
              "score": 1.73,
              "se": 0.0
            },
            "formal_math": {
              "score": 0.5,
              "se": 0.0
            },
            "sci_algo": {
              "score": 6.86,
              "se": 0.0
            },
            "visual_coding": {
              "score": 5.94,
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
          "score": 4.07,
          "pillars": {
            "systems_eng": {
              "score": 3.79,
              "se": 1.56
            },
            "formal_math": {
              "score": 4.02,
              "se": 1.77
            },
            "sci_algo": {
              "score": 5.19,
              "se": 2.11
            },
            "visual_coding": {
              "score": 4.02,
              "se": 1.7
            },
            "compilers_fv": {
              "score": 3.59,
              "se": 1.65
            },
            "embodied_plan": {
              "score": 3.46,
              "se": 1.6
            }
          },
          "elo": 866,
          "elo_se": 84,
          "theta": -3.171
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
          "score": 1.24,
          "pillars": {
            "systems_eng": {
              "score": 1.73,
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
              "score": 2.59,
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
          "score": 2.2,
          "pillars": {
            "systems_eng": {
              "score": 2.4,
              "se": 1.03
            },
            "formal_math": {
              "score": 1.92,
              "se": 0.89
            },
            "sci_algo": {
              "score": 2.21,
              "se": 0.99
            },
            "visual_coding": {
              "score": 2.49,
              "se": 1.09
            },
            "compilers_fv": {
              "score": 2.05,
              "se": 0.97
            },
            "embodied_plan": {
              "score": 1.97,
              "se": 0.93
            }
          },
          "elo": 741,
          "elo_se": 100,
          "theta": -3.797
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
          "score": 0.78,
          "pillars": {
            "systems_eng": {
              "score": 0.81,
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
              "score": 3.86,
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
          "score": 1.67,
          "pillars": {
            "systems_eng": {
              "score": 1.6,
              "se": 0.71
            },
            "formal_math": {
              "score": 1.51,
              "se": 0.71
            },
            "sci_algo": {
              "score": 1.44,
              "se": 0.66
            },
            "visual_coding": {
              "score": 2.45,
              "se": 1.07
            },
            "compilers_fv": {
              "score": 1.6,
              "se": 0.77
            },
            "embodied_plan": {
              "score": 1.54,
              "se": 0.73
            }
          },
          "elo": 687,
          "elo_se": 108,
          "theta": -4.066
        }
      }
    }
  ]
};
