/**
 * Public Aggregated LLM Evaluation Index (AA-Index)
 * Strictly aggregate capability scores only — zero task metadata, prompts, or traces.
 */
window.EVAL_LEADERBOARD_DATA = {
  "updated_at": "2027-01-01",
  "model_count": 27,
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
          "score": 66.7,
          "pillars": {
            "systems_eng": {
              "score": 45.55,
              "se": 0.0
            },
            "formal_math": {
              "score": 50.98,
              "se": 0.0
            },
            "sci_algo": {
              "score": 64.7,
              "se": 0.0
            },
            "visual_coding": {
              "score": 76.45,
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
          "score": 87.26,
          "pillars": {
            "systems_eng": {
              "score": 84.25,
              "se": 5.61
            },
            "formal_math": {
              "score": 89.16,
              "se": 3.64
            },
            "sci_algo": {
              "score": 87.18,
              "se": 4.75
            },
            "visual_coding": {
              "score": 88.23,
              "se": 4.52
            },
            "compilers_fv": {
              "score": 88.93,
              "se": 4.66
            },
            "embodied_plan": {
              "score": 87.65,
              "se": 5.39
            }
          },
          "elo": 1890,
          "elo_se": 71,
          "theta": 1.952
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
              "score": 84.54,
              "se": 0.0
            },
            "formal_math": {
              "score": 37.88,
              "se": 0.0
            },
            "sci_algo": {
              "score": 96.82,
              "se": 0.0
            },
            "visual_coding": {
              "score": 40.47,
              "se": 0.0
            },
            "compilers_fv": {
              "score": 72.95,
              "se": 0.0
            },
            "embodied_plan": {
              "score": 100.0,
              "se": 0.0
            }
          }
        },
        "irt": {
          "score": 86.36,
          "pillars": {
            "systems_eng": {
              "score": 91.05,
              "se": 3.53
            },
            "formal_math": {
              "score": 85.28,
              "se": 4.7
            },
            "sci_algo": {
              "score": 89.95,
              "se": 3.88
            },
            "visual_coding": {
              "score": 76.63,
              "se": 7.58
            },
            "compilers_fv": {
              "score": 85.25,
              "se": 5.88
            },
            "embodied_plan": {
              "score": 86.27,
              "se": 5.9
            }
          },
          "elo": 1866,
          "elo_se": 70,
          "theta": 1.829
        }
      }
    },
    {
      "id": "deepseek-v4-1-flash-1214",
      "name": "DeepSeek V4.1 Flash-1214",
      "lines": [
        "DeepSeek V4.1",
        "Flash-1214"
      ],
      "brand": {
        "family": "DeepSeek",
        "code": "D",
        "color": "#3B5BDB",
        "darkColor": "#4F6EF0"
      },
      "avg_dur_min": 199.5,
      "refused_count": 0,
      "metrics": {
        "pass": {
          "score": 69.96,
          "pillars": {
            "systems_eng": {
              "score": 77.78,
              "se": 0.0
            },
            "formal_math": {
              "score": 45.0,
              "se": 0.0
            },
            "sci_algo": {
              "score": 57.14,
              "se": 0.0
            },
            "visual_coding": {
              "score": 61.54,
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
          "score": 82.52,
          "pillars": {
            "systems_eng": {
              "score": 92.84,
              "se": 0.0
            },
            "formal_math": {
              "score": 45.0,
              "se": 0.0
            },
            "sci_algo": {
              "score": 89.48,
              "se": 0.0
            },
            "visual_coding": {
              "score": 81.34,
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
          "score": 47.97,
          "pillars": {
            "systems_eng": {
              "score": 43.71,
              "se": 0.0
            },
            "formal_math": {
              "score": 26.85,
              "se": 0.0
            },
            "sci_algo": {
              "score": 33.03,
              "se": 0.0
            },
            "visual_coding": {
              "score": 24.84,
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
          "score": 71.97,
          "pillars": {
            "systems_eng": {
              "score": 75.79,
              "se": 7.57
            },
            "formal_math": {
              "score": 72.56,
              "se": 7.51
            },
            "sci_algo": {
              "score": 66.29,
              "se": 9.25
            },
            "visual_coding": {
              "score": 67.5,
              "se": 9.18
            },
            "compilers_fv": {
              "score": 76.94,
              "se": 8.09
            },
            "embodied_plan": {
              "score": 72.21,
              "se": 9.94
            }
          },
          "elo": 1687,
          "elo_se": 65,
          "theta": 0.935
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
          "score": 47.18,
          "pillars": {
            "systems_eng": {
              "score": 43.71,
              "se": 0.0
            },
            "formal_math": {
              "score": 17.56,
              "se": 0.0
            },
            "sci_algo": {
              "score": 38.84,
              "se": 0.0
            },
            "visual_coding": {
              "score": 29.2,
              "se": 0.0
            },
            "compilers_fv": {
              "score": 94.76,
              "se": 0.0
            },
            "embodied_plan": {
              "score": 100.0,
              "se": 0.0
            }
          }
        },
        "irt": {
          "score": 67.89,
          "pillars": {
            "systems_eng": {
              "score": 73.14,
              "se": 8.04
            },
            "formal_math": {
              "score": 63.78,
              "se": 8.83
            },
            "sci_algo": {
              "score": 66.95,
              "se": 9.17
            },
            "visual_coding": {
              "score": 64.26,
              "se": 9.57
            },
            "compilers_fv": {
              "score": 69.67,
              "se": 9.48
            },
            "embodied_plan": {
              "score": 67.97,
              "se": 10.76
            }
          },
          "elo": 1646,
          "elo_se": 64,
          "theta": 0.728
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
          "score": 37.82,
          "pillars": {
            "systems_eng": {
              "score": 34.7,
              "se": 0.0
            },
            "formal_math": {
              "score": 3.99,
              "se": 0.0
            },
            "sci_algo": {
              "score": 35.59,
              "se": 0.0
            },
            "visual_coding": {
              "score": 21.24,
              "se": 0.0
            },
            "compilers_fv": {
              "score": 72.95,
              "se": 0.0
            },
            "embodied_plan": {
              "score": 100.0,
              "se": 0.0
            }
          }
        },
        "irt": {
          "score": 46.14,
          "pillars": {
            "systems_eng": {
              "score": 45.55,
              "se": 9.54
            },
            "formal_math": {
              "score": 39.47,
              "se": 9.55
            },
            "sci_algo": {
              "score": 52.73,
              "se": 10.22
            },
            "visual_coding": {
              "score": 41.28,
              "se": 9.93
            },
            "compilers_fv": {
              "score": 53.5,
              "se": 10.93
            },
            "embodied_plan": {
              "score": 47.55,
              "se": 12.2
            }
          },
          "elo": 1470,
          "elo_se": 61,
          "theta": -0.15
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
          "score": 34.22,
          "pillars": {
            "systems_eng": {
              "score": 19.32,
              "se": 0.0
            },
            "formal_math": {
              "score": 12.06,
              "se": 0.0
            },
            "sci_algo": {
              "score": 30.55,
              "se": 0.0
            },
            "visual_coding": {
              "score": 36.49,
              "se": 0.0
            },
            "compilers_fv": {
              "score": 50.05,
              "se": 0.0
            },
            "embodied_plan": {
              "score": 100.0,
              "se": 0.0
            }
          }
        },
        "irt": {
          "score": 43.72,
          "pillars": {
            "systems_eng": {
              "score": 40.6,
              "se": 9.21
            },
            "formal_math": {
              "score": 41.87,
              "se": 9.68
            },
            "sci_algo": {
              "score": 46.98,
              "se": 10.17
            },
            "visual_coding": {
              "score": 43.85,
              "se": 10.1
            },
            "compilers_fv": {
              "score": 46.9,
              "se": 10.9
            },
            "embodied_plan": {
              "score": 45.32,
              "se": 12.11
            }
          },
          "elo": 1451,
          "elo_se": 61,
          "theta": -0.244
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
          "score": 32.8,
          "pillars": {
            "systems_eng": {
              "score": 33.02,
              "se": 0.0
            },
            "formal_math": {
              "score": 3.99,
              "se": 0.0
            },
            "sci_algo": {
              "score": 24.37,
              "se": 0.0
            },
            "visual_coding": {
              "score": 11.73,
              "se": 0.0
            },
            "compilers_fv": {
              "score": 63.34,
              "se": 0.0
            },
            "embodied_plan": {
              "score": 100.0,
              "se": 0.0
            }
          }
        },
        "irt": {
          "score": 37.22,
          "pillars": {
            "systems_eng": {
              "score": 36.76,
              "se": 8.83
            },
            "formal_math": {
              "score": 33.87,
              "se": 9.06
            },
            "sci_algo": {
              "score": 42.39,
              "se": 9.93
            },
            "visual_coding": {
              "score": 31.65,
              "se": 8.85
            },
            "compilers_fv": {
              "score": 41.63,
              "se": 10.61
            },
            "embodied_plan": {
              "score": 38.84,
              "se": 11.56
            }
          },
          "elo": 1395,
          "elo_se": 61,
          "theta": -0.524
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
          "score": 31.03,
          "pillars": {
            "systems_eng": {
              "score": 22.57,
              "se": 0.0
            },
            "formal_math": {
              "score": 3.99,
              "se": 0.0
            },
            "sci_algo": {
              "score": 10.19,
              "se": 0.0
            },
            "visual_coding": {
              "score": 44.97,
              "se": 0.0
            },
            "compilers_fv": {
              "score": 50.05,
              "se": 0.0
            },
            "embodied_plan": {
              "score": 100.0,
              "se": 0.0
            }
          }
        },
        "irt": {
          "score": 36.74,
          "pillars": {
            "systems_eng": {
              "score": 33.48,
              "se": 8.43
            },
            "formal_math": {
              "score": 33.87,
              "se": 9.06
            },
            "sci_algo": {
              "score": 31.02,
              "se": 8.64
            },
            "visual_coding": {
              "score": 47.53,
              "se": 10.25
            },
            "compilers_fv": {
              "score": 41.63,
              "se": 10.61
            },
            "embodied_plan": {
              "score": 38.84,
              "se": 11.56
            }
          },
          "elo": 1395,
          "elo_se": 61,
          "theta": -0.524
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
          "score": 25.76,
          "pillars": {
            "systems_eng": {
              "score": 27.48,
              "se": 0.0
            },
            "formal_math": {
              "score": 9.86,
              "se": 0.0
            },
            "sci_algo": {
              "score": 15.06,
              "se": 0.0
            },
            "visual_coding": {
              "score": 16.2,
              "se": 0.0
            },
            "compilers_fv": {
              "score": 14.85,
              "se": 0.0
            },
            "embodied_plan": {
              "score": 100.0,
              "se": 0.0
            }
          }
        },
        "irt": {
          "score": 35.47,
          "pillars": {
            "systems_eng": {
              "score": 38.89,
              "se": 9.05
            },
            "formal_math": {
              "score": 36.2,
              "se": 9.29
            },
            "sci_algo": {
              "score": 33.26,
              "se": 8.98
            },
            "visual_coding": {
              "score": 33.97,
              "se": 9.18
            },
            "compilers_fv": {
              "score": 31.21,
              "se": 9.39
            },
            "embodied_plan": {
              "score": 36.78,
              "se": 11.3
            }
          },
          "elo": 1377,
          "elo_se": 61,
          "theta": -0.616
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
          "score": 24.39,
          "pillars": {
            "systems_eng": {
              "score": 12.7,
              "se": 0.0
            },
            "formal_math": {
              "score": 3.99,
              "se": 0.0
            },
            "sci_algo": {
              "score": 10.73,
              "se": 0.0
            },
            "visual_coding": {
              "score": 30.74,
              "se": 0.0
            },
            "compilers_fv": {
              "score": 32.29,
              "se": 0.0
            },
            "embodied_plan": {
              "score": 100.0,
              "se": 0.0
            }
          }
        },
        "irt": {
          "score": 25.24,
          "pillars": {
            "systems_eng": {
              "score": 24.06,
              "se": 6.91
            },
            "formal_math": {
              "score": 26.07,
              "se": 7.94
            },
            "sci_algo": {
              "score": 20.98,
              "se": 6.69
            },
            "visual_coding": {
              "score": 30.79,
              "se": 8.72
            },
            "compilers_fv": {
              "score": 24.07,
              "se": 8.03
            },
            "embodied_plan": {
              "score": 27.3,
              "se": 9.57
            }
          },
          "elo": 1283,
          "elo_se": 62,
          "theta": -1.083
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
          "score": 17.53,
          "pillars": {
            "systems_eng": {
              "score": 29.36,
              "se": 0.0
            },
            "formal_math": {
              "score": 2.84,
              "se": 0.0
            },
            "sci_algo": {
              "score": 8.62,
              "se": 0.0
            },
            "visual_coding": {
              "score": 16.87,
              "se": 0.0
            },
            "compilers_fv": {
              "score": 17.76,
              "se": 0.0
            },
            "embodied_plan": {
              "score": 34.05,
              "se": 0.0
            }
          }
        },
        "irt": {
          "score": 27.88,
          "pillars": {
            "systems_eng": {
              "score": 37.22,
              "se": 8.88
            },
            "formal_math": {
              "score": 24.08,
              "se": 7.57
            },
            "sci_algo": {
              "score": 22.01,
              "se": 6.93
            },
            "visual_coding": {
              "score": 28.61,
              "se": 8.37
            },
            "compilers_fv": {
              "score": 25.42,
              "se": 8.32
            },
            "embodied_plan": {
              "score": 24.53,
              "se": 8.91
            }
          },
          "elo": 1302,
          "elo_se": 61,
          "theta": -0.989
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
          "score": 19.24,
          "pillars": {
            "systems_eng": {
              "score": 12.7,
              "se": 0.0
            },
            "formal_math": {
              "score": 1.23,
              "se": 0.0
            },
            "sci_algo": {
              "score": 14.1,
              "se": 0.0
            },
            "visual_coding": {
              "score": 15.37,
              "se": 0.0
            },
            "compilers_fv": {
              "score": 8.15,
              "se": 0.0
            },
            "embodied_plan": {
              "score": 100.0,
              "se": 0.0
            }
          }
        },
        "irt": {
          "score": 21.85,
          "pillars": {
            "systems_eng": {
              "score": 22.12,
              "se": 6.52
            },
            "formal_math": {
              "score": 17.92,
              "se": 6.2
            },
            "sci_algo": {
              "score": 24.5,
              "se": 7.46
            },
            "visual_coding": {
              "score": 24.86,
              "se": 7.67
            },
            "compilers_fv": {
              "score": 18.36,
              "se": 6.64
            },
            "embodied_plan": {
              "score": 23.93,
              "se": 8.75
            }
          },
          "elo": 1245,
          "elo_se": 62,
          "theta": -1.274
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
          "score": 22.85,
          "pillars": {
            "systems_eng": {
              "score": 7.8,
              "se": 0.0
            },
            "formal_math": {
              "score": 4.36,
              "se": 0.0
            },
            "sci_algo": {
              "score": 8.85,
              "se": 0.0
            },
            "visual_coding": {
              "score": 37.84,
              "se": 0.0
            },
            "compilers_fv": {
              "score": 23.0,
              "se": 0.0
            },
            "embodied_plan": {
              "score": 100.0,
              "se": 0.0
            }
          }
        },
        "irt": {
          "score": 18.41,
          "pillars": {
            "systems_eng": {
              "score": 14.07,
              "se": 4.67
            },
            "formal_math": {
              "score": 18.49,
              "se": 6.34
            },
            "sci_algo": {
              "score": 17.09,
              "se": 5.74
            },
            "visual_coding": {
              "score": 22.47,
              "se": 7.17
            },
            "compilers_fv": {
              "score": 22.19,
              "se": 7.6
            },
            "embodied_plan": {
              "score": 20.8,
              "se": 7.9
            }
          },
          "elo": 1206,
          "elo_se": 63,
          "theta": -1.47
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
              "score": 12.26,
              "se": 0.0
            },
            "formal_math": {
              "score": 7.22,
              "se": 0.0
            },
            "sci_algo": {
              "score": 15.35,
              "se": 0.0
            },
            "visual_coding": {
              "score": 19.28,
              "se": 0.0
            },
            "compilers_fv": {
              "score": 13.39,
              "se": 0.0
            },
            "embodied_plan": {
              "score": 100.0,
              "se": 0.0
            }
          }
        },
        "irt": {
          "score": 19.02,
          "pillars": {
            "systems_eng": {
              "score": 18.01,
              "se": 5.63
            },
            "formal_math": {
              "score": 24.32,
              "se": 7.61
            },
            "sci_algo": {
              "score": 17.09,
              "se": 5.74
            },
            "visual_coding": {
              "score": 14.77,
              "se": 5.25
            },
            "compilers_fv": {
              "score": 19.01,
              "se": 6.81
            },
            "embodied_plan": {
              "score": 20.8,
              "se": 7.9
            }
          },
          "elo": 1206,
          "elo_se": 63,
          "theta": -1.47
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
          "score": 16.19,
          "pillars": {
            "systems_eng": {
              "score": 15.01,
              "se": 0.0
            },
            "formal_math": {
              "score": 7.19,
              "se": 0.0
            },
            "sci_algo": {
              "score": 6.44,
              "se": 0.0
            },
            "visual_coding": {
              "score": 28.72,
              "se": 0.0
            },
            "compilers_fv": {
              "score": 17.76,
              "se": 0.0
            },
            "embodied_plan": {
              "score": 34.05,
              "se": 0.0
            }
          }
        },
        "irt": {
          "score": 20.43,
          "pillars": {
            "systems_eng": {
              "score": 21.18,
              "se": 6.33
            },
            "formal_math": {
              "score": 22.45,
              "se": 7.24
            },
            "sci_algo": {
              "score": 18.03,
              "se": 5.98
            },
            "visual_coding": {
              "score": 20.73,
              "se": 6.78
            },
            "compilers_fv": {
              "score": 20.22,
              "se": 7.13
            },
            "embodied_plan": {
              "score": 18.6,
              "se": 7.25
            }
          },
          "elo": 1226,
          "elo_se": 63,
          "theta": -1.371
        }
      }
    },
    {
      "id": "deepseek-v4-1-flash-1017",
      "name": "DeepSeek V4.1 Flash-1017",
      "lines": [
        "DeepSeek V4.1",
        "Flash-1017"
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
          "score": 17.69,
          "pillars": {
            "systems_eng": {
              "score": 13.46,
              "se": 0.0
            },
            "formal_math": {
              "score": 6.61,
              "se": 0.0
            },
            "sci_algo": {
              "score": 6.44,
              "se": 0.0
            },
            "visual_coding": {
              "score": 8.09,
              "se": 0.0
            },
            "compilers_fv": {
              "score": 5.24,
              "se": 0.0
            },
            "embodied_plan": {
              "score": 100.0,
              "se": 0.0
            }
          }
        },
        "irt": {
          "score": 15.94,
          "pillars": {
            "systems_eng": {
              "score": 18.43,
              "se": 5.73
            },
            "formal_math": {
              "score": 14.08,
              "se": 5.17
            },
            "sci_algo": {
              "score": 15.29,
              "se": 5.26
            },
            "visual_coding": {
              "score": 15.19,
              "se": 5.37
            },
            "compilers_fv": {
              "score": 14.1,
              "se": 5.42
            },
            "embodied_plan": {
              "score": 17.91,
              "se": 7.04
            }
          },
          "elo": 1166,
          "elo_se": 64,
          "theta": -1.672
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
          "score": 15.34,
          "pillars": {
            "systems_eng": {
              "score": 15.44,
              "se": 0.0
            },
            "formal_math": {
              "score": 1.23,
              "se": 0.0
            },
            "sci_algo": {
              "score": 13.36,
              "se": 0.0
            },
            "visual_coding": {
              "score": 5.98,
              "se": 0.0
            },
            "compilers_fv": {
              "score": 37.76,
              "se": 0.0
            },
            "embodied_plan": {
              "score": 34.05,
              "se": 0.0
            }
          }
        },
        "irt": {
          "score": 17.29,
          "pillars": {
            "systems_eng": {
              "score": 17.17,
              "se": 5.43
            },
            "formal_math": {
              "score": 15.01,
              "se": 5.43
            },
            "sci_algo": {
              "score": 21.12,
              "se": 6.72
            },
            "visual_coding": {
              "score": 13.91,
              "se": 5.01
            },
            "compilers_fv": {
              "score": 20.88,
              "se": 7.29
            },
            "embodied_plan": {
              "score": 16.01,
              "se": 6.42
            }
          },
          "elo": 1186,
          "elo_se": 64,
          "theta": -1.57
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
          "score": 8.59,
          "pillars": {
            "systems_eng": {
              "score": 11.47,
              "se": 0.0
            },
            "formal_math": {
              "score": 0.49,
              "se": 0.0
            },
            "sci_algo": {
              "score": 5.58,
              "se": 0.0
            },
            "visual_coding": {
              "score": 8.09,
              "se": 0.0
            },
            "compilers_fv": {
              "score": 0.0,
              "se": 0.0
            },
            "embodied_plan": {
              "score": 34.05,
              "se": 0.0
            }
          }
        },
        "irt": {
          "score": 9.96,
          "pillars": {
            "systems_eng": {
              "score": 12.33,
              "se": 4.21
            },
            "formal_math": {
              "score": 8.23,
              "se": 3.33
            },
            "sci_algo": {
              "score": 9.54,
              "se": 3.57
            },
            "visual_coding": {
              "score": 10.84,
              "se": 4.08
            },
            "compilers_fv": {
              "score": 7.83,
              "se": 3.32
            },
            "embodied_plan": {
              "score": 9.53,
              "se": 4.1
            }
          },
          "elo": 1056,
          "elo_se": 69,
          "theta": -2.222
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
          "score": 10.02,
          "pillars": {
            "systems_eng": {
              "score": 14.93,
              "se": 0.0
            },
            "formal_math": {
              "score": 0.0,
              "se": 0.0
            },
            "sci_algo": {
              "score": 7.88,
              "se": 0.0
            },
            "visual_coding": {
              "score": 5.56,
              "se": 0.0
            },
            "compilers_fv": {
              "score": 5.24,
              "se": 0.0
            },
            "embodied_plan": {
              "score": 34.05,
              "se": 0.0
            }
          }
        },
        "irt": {
          "score": 8.98,
          "pillars": {
            "systems_eng": {
              "score": 11.55,
              "se": 4.0
            },
            "formal_math": {
              "score": 6.27,
              "se": 2.63
            },
            "sci_algo": {
              "score": 10.33,
              "se": 3.82
            },
            "visual_coding": {
              "score": 7.19,
              "se": 2.87
            },
            "compilers_fv": {
              "score": 8.65,
              "se": 3.61
            },
            "embodied_plan": {
              "score": 8.63,
              "se": 3.75
            }
          },
          "elo": 1031,
          "elo_se": 70,
          "theta": -2.344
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
          "score": 13.11,
          "pillars": {
            "systems_eng": {
              "score": 0.93,
              "se": 0.0
            },
            "formal_math": {
              "score": 1.15,
              "se": 0.0
            },
            "sci_algo": {
              "score": 9.7,
              "se": 0.0
            },
            "visual_coding": {
              "score": 5.98,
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
          "score": 6.88,
          "pillars": {
            "systems_eng": {
              "score": 4.64,
              "se": 1.85
            },
            "formal_math": {
              "score": 6.23,
              "se": 2.61
            },
            "sci_algo": {
              "score": 10.27,
              "se": 3.8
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
              "score": 8.56,
              "se": 3.72
            }
          },
          "elo": 979,
          "elo_se": 74,
          "theta": -2.603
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
          "score": 14.08,
          "pillars": {
            "systems_eng": {
              "score": 0.93,
              "se": 0.0
            },
            "formal_math": {
              "score": 58.63,
              "se": 0.0
            },
            "sci_algo": {
              "score": 6.06,
              "se": 0.0
            },
            "visual_coding": {
              "score": 6.85,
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
          "score": 17.53,
          "pillars": {
            "systems_eng": {
              "score": 7.83,
              "se": 2.91
            },
            "formal_math": {
              "score": 45.23,
              "se": 9.79
            },
            "sci_algo": {
              "score": 12.49,
              "se": 4.47
            },
            "visual_coding": {
              "score": 12.26,
              "se": 4.52
            },
            "compilers_fv": {
              "score": 10.97,
              "se": 4.42
            },
            "embodied_plan": {
              "score": 11.18,
              "se": 4.73
            }
          },
          "elo": 1145,
          "elo_se": 65,
          "theta": -1.776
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
          "score": 7.41,
          "pillars": {
            "systems_eng": {
              "score": 5.14,
              "se": 0.0
            },
            "formal_math": {
              "score": 2.72,
              "se": 0.0
            },
            "sci_algo": {
              "score": 2.89,
              "se": 0.0
            },
            "visual_coding": {
              "score": 6.85,
              "se": 0.0
            },
            "compilers_fv": {
              "score": 5.24,
              "se": 0.0
            },
            "embodied_plan": {
              "score": 34.05,
              "se": 0.0
            }
          }
        },
        "irt": {
          "score": 5.97,
          "pillars": {
            "systems_eng": {
              "score": 5.87,
              "se": 2.27
            },
            "formal_math": {
              "score": 5.6,
              "se": 2.38
            },
            "sci_algo": {
              "score": 5.77,
              "se": 2.32
            },
            "visual_coding": {
              "score": 6.49,
              "se": 2.61
            },
            "compilers_fv": {
              "score": 6.32,
              "se": 2.75
            },
            "embodied_plan": {
              "score": 6.17,
              "se": 2.75
            }
          },
          "elo": 951,
          "elo_se": 76,
          "theta": -2.743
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
          "score": 6.17,
          "pillars": {
            "systems_eng": {
              "score": 3.15,
              "se": 0.0
            },
            "formal_math": {
              "score": 0.0,
              "se": 0.0
            },
            "sci_algo": {
              "score": 2.4,
              "se": 0.0
            },
            "visual_coding": {
              "score": 10.3,
              "se": 0.0
            },
            "compilers_fv": {
              "score": 0.0,
              "se": 0.0
            },
            "embodied_plan": {
              "score": 34.05,
              "se": 0.0
            }
          }
        },
        "irt": {
          "score": 4.46,
          "pillars": {
            "systems_eng": {
              "score": 4.06,
              "se": 1.65
            },
            "formal_math": {
              "score": 3.61,
              "se": 1.6
            },
            "sci_algo": {
              "score": 4.66,
              "se": 1.92
            },
            "visual_coding": {
              "score": 6.23,
              "se": 2.52
            },
            "compilers_fv": {
              "score": 3.97,
              "se": 1.8
            },
            "embodied_plan": {
              "score": 4.75,
              "se": 2.15
            }
          },
          "elo": 890,
          "elo_se": 81,
          "theta": -3.051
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
          "score": 3.67,
          "pillars": {
            "systems_eng": {
              "score": 4.08,
              "se": 0.0
            },
            "formal_math": {
              "score": 0.49,
              "se": 0.0
            },
            "sci_algo": {
              "score": 1.25,
              "se": 0.0
            },
            "visual_coding": {
              "score": 11.31,
              "se": 0.0
            },
            "compilers_fv": {
              "score": 5.24,
              "se": 0.0
            },
            "embodied_plan": {
              "score": 0.0,
              "se": 0.0
            }
          }
        },
        "irt": {
          "score": 5.27,
          "pillars": {
            "systems_eng": {
              "score": 5.33,
              "se": 2.09
            },
            "formal_math": {
              "score": 5.0,
              "se": 2.15
            },
            "sci_algo": {
              "score": 4.36,
              "se": 1.81
            },
            "visual_coding": {
              "score": 6.96,
              "se": 2.78
            },
            "compilers_fv": {
              "score": 5.6,
              "se": 2.47
            },
            "embodied_plan": {
              "score": 4.38,
              "se": 2.0
            }
          },
          "elo": 922,
          "elo_se": 78,
          "theta": -2.892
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
          "score": 2.61,
          "pillars": {
            "systems_eng": {
              "score": 1.76,
              "se": 0.0
            },
            "formal_math": {
              "score": 0.49,
              "se": 0.0
            },
            "sci_algo": {
              "score": 6.73,
              "se": 0.0
            },
            "visual_coding": {
              "score": 5.75,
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
          "score": 3.87,
          "pillars": {
            "systems_eng": {
              "score": 3.6,
              "se": 1.48
            },
            "formal_math": {
              "score": 3.85,
              "se": 1.7
            },
            "sci_algo": {
              "score": 4.93,
              "se": 2.02
            },
            "visual_coding": {
              "score": 3.84,
              "se": 1.63
            },
            "compilers_fv": {
              "score": 3.42,
              "se": 1.57
            },
            "embodied_plan": {
              "score": 3.29,
              "se": 1.52
            }
          },
          "elo": 856,
          "elo_se": 84,
          "theta": -3.222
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
          "score": 1.23,
          "pillars": {
            "systems_eng": {
              "score": 1.76,
              "se": 0.0
            },
            "formal_math": {
              "score": 0.0,
              "se": 0.0
            },
            "sci_algo": {
              "score": 2.3,
              "se": 0.0
            },
            "visual_coding": {
              "score": 2.53,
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
          "score": 2.09,
          "pillars": {
            "systems_eng": {
              "score": 2.28,
              "se": 0.98
            },
            "formal_math": {
              "score": 1.84,
              "se": 0.85
            },
            "sci_algo": {
              "score": 2.1,
              "se": 0.94
            },
            "visual_coding": {
              "score": 2.38,
              "se": 1.04
            },
            "compilers_fv": {
              "score": 1.95,
              "se": 0.93
            },
            "embodied_plan": {
              "score": 1.88,
              "se": 0.89
            }
          },
          "elo": 731,
          "elo_se": 100,
          "theta": -3.846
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
          "score": 0.77,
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
              "score": 3.77,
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
          "score": 1.6,
          "pillars": {
            "systems_eng": {
              "score": 1.53,
              "se": 0.68
            },
            "formal_math": {
              "score": 1.45,
              "se": 0.68
            },
            "sci_algo": {
              "score": 1.36,
              "se": 0.63
            },
            "visual_coding": {
              "score": 2.35,
              "se": 1.03
            },
            "compilers_fv": {
              "score": 1.52,
              "se": 0.73
            },
            "embodied_plan": {
              "score": 1.47,
              "se": 0.7
            }
          },
          "elo": 677,
          "elo_se": 108,
          "theta": -4.113
        }
      }
    }
  ]
};
