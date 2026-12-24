// 互動情境每一樣東西在畫面上的位置：工具產生的（python tools/paper-scenes.py），不要手改。
// u、v＝那一片底邊的中點在 16:9 畫面裡的位置（0～1，v 從下往上）；w、h＝佔畫面寬、高的比例；order 越大越前面。
export const RoutineRig = {
  "kindergarten": {
    "gate": {
      "bg": "routine_kindergarten_gate_bg",
      "tilt": 0.866,
      "pieces": [
        {
          "id": "teacher",
          "art": "routine_kindergarten_gate_teacher",
          "u": 0.7268,
          "v": 0.3811,
          "w": 0.1714,
          "h": 0.309,
          "order": 0,
          "shadow": {
            "art": "routine_kindergarten_gate_teacher_shadow",
            "u": 0.7354,
            "v": 0.3646,
            "w": 0.1709,
            "h": 0.0339
          },
          "doll": {
            "id": "elephant",
            "u": 0.7266,
            "v": 0.3818,
            "k": 0.0002258
          }
        },
        {
          "id": "pal1",
          "art": "routine_kindergarten_gate_pal1_rabbit",
          "u": 0.2219,
          "v": 0.3802,
          "w": 0.1011,
          "h": 0.3047,
          "order": 1,
          "shadow": {
            "art": "routine_kindergarten_gate_pal1_shadow",
            "u": 0.2268,
            "v": 0.3646,
            "w": 0.1001,
            "h": 0.0339
          },
          "cast": {
            "rabbit": {
              "art": "routine_kindergarten_gate_pal1_rabbit",
              "u": 0.2219,
              "v": 0.3802,
              "w": 0.1011,
              "h": 0.3047,
              "doll": {
                "id": "rabbit",
                "u": 0.2217,
                "v": 0.3818,
                "k": 0.0001881
              }
            },
            "pig": {
              "art": "routine_kindergarten_gate_pal1_pig",
              "u": 0.2219,
              "v": 0.3802,
              "w": 0.0991,
              "h": 0.2352,
              "doll": {
                "id": "pig",
                "u": 0.2217,
                "v": 0.3818,
                "k": 0.0001769
              }
            },
            "koala": {
              "art": "routine_kindergarten_gate_pal1_koala",
              "u": 0.2222,
              "v": 0.3811,
              "w": 0.1357,
              "h": 0.2396,
              "doll": {
                "id": "koala",
                "u": 0.2217,
                "v": 0.3818,
                "k": 0.0001769
              }
            },
            "penguin": {
              "art": "routine_kindergarten_gate_pal1_penguin",
              "u": 0.2217,
              "v": 0.3802,
              "w": 0.0908,
              "h": 0.2188,
              "doll": {
                "id": "penguin",
                "u": 0.2217,
                "v": 0.3818,
                "k": 0.0001693
              }
            }
          },
          "doll": {
            "id": "rabbit",
            "u": 0.2217,
            "v": 0.3818,
            "k": 0.0001881
          }
        },
        {
          "id": "bear",
          "art": "routine_kindergarten_gate_bear",
          "u": 0.5254,
          "v": 0.2639,
          "w": 0.1172,
          "h": 0.2665,
          "order": 2,
          "shadow": {
            "art": "routine_kindergarten_gate_bear_shadow",
            "u": 0.5315,
            "v": 0.2474,
            "w": 0.1167,
            "h": 0.0347
          },
          "alts": {
            "sad": {
              "art": "routine_kindergarten_gate_bear_sad",
              "u": 0.5205,
              "v": 0.2639,
              "w": 0.1162,
              "h": 0.2665,
              "doll": {
                "id": "bear",
                "u": 0.5254,
                "v": 0.2648,
                "k": 0.0001944,
                "wear": [
                  "pack",
                  "cap"
                ],
                "face": "sad"
              }
            }
          },
          "doll": {
            "id": "bear",
            "u": 0.5254,
            "v": 0.2648,
            "k": 0.0001944,
            "wear": [
              "pack",
              "cap"
            ]
          }
        },
        {
          "id": "dad",
          "art": "routine_kindergarten_gate_dad",
          "u": 0.3721,
          "v": 0.2543,
          "w": 0.1543,
          "h": 0.3377,
          "order": 3,
          "shadow": {
            "art": "routine_kindergarten_gate_dad_shadow",
            "u": 0.3801,
            "v": 0.2378,
            "w": 0.1538,
            "h": 0.0347
          },
          "doll": {
            "id": "dad",
            "u": 0.3724,
            "v": 0.2551,
            "k": 0.0002572
          }
        },
        {
          "id": "pal2",
          "art": "routine_kindergarten_gate_pal2_cat",
          "u": 0.675,
          "v": 0.112,
          "w": 0.0972,
          "h": 0.2361,
          "order": 4,
          "shadow": {
            "art": "routine_kindergarten_gate_pal2_shadow",
            "u": 0.6799,
            "v": 0.0955,
            "w": 0.0972,
            "h": 0.0365
          },
          "cast": {
            "cat": {
              "art": "routine_kindergarten_gate_pal2_cat",
              "u": 0.675,
              "v": 0.112,
              "w": 0.0972,
              "h": 0.2361,
              "doll": {
                "id": "cat",
                "u": 0.6722,
                "v": 0.1137,
                "k": 0.0001741
              }
            },
            "frog": {
              "art": "routine_kindergarten_gate_pal2_frog",
              "u": 0.6721,
              "v": 0.1128,
              "w": 0.0972,
              "h": 0.2483,
              "doll": {
                "id": "frog",
                "u": 0.6722,
                "v": 0.1137,
                "k": 0.0001822
              }
            },
            "deer": {
              "art": "routine_kindergarten_gate_pal2_deer",
              "u": 0.6724,
              "v": 0.112,
              "w": 0.1396,
              "h": 0.2708,
              "doll": {
                "id": "deer",
                "u": 0.6722,
                "v": 0.1137,
                "k": 0.0001902
              }
            },
            "lion": {
              "art": "routine_kindergarten_gate_pal2_lion",
              "u": 0.6721,
              "v": 0.112,
              "w": 0.1372,
              "h": 0.2795,
              "doll": {
                "id": "lion",
                "u": 0.6722,
                "v": 0.1137,
                "k": 0.0001983
              }
            }
          },
          "doll": {
            "id": "cat",
            "u": 0.6722,
            "v": 0.1137,
            "k": 0.0001741
          }
        },
        {
          "id": "mailbox",
          "art": "routine_kindergarten_gate_mailbox",
          "u": 0.3123,
          "v": 0.0911,
          "w": 0.0991,
          "h": 0.2248,
          "order": 5,
          "shadow": {
            "art": "routine_kindergarten_gate_mailbox_shadow",
            "u": 0.3171,
            "v": 0.0747,
            "w": 0.0981,
            "h": 0.0365
          }
        },
        {
          "id": "flowers",
          "art": "routine_kindergarten_gate_flowers",
          "u": 0.5005,
          "v": 0.0425,
          "w": 0.2158,
          "h": 0.1918,
          "order": 6,
          "shadow": {
            "art": "routine_kindergarten_gate_flowers_shadow",
            "u": 0.5115,
            "v": 0.026,
            "w": 0.2163,
            "h": 0.0365
          },
          "doll": {
            "id": "flowers3",
            "u": 0.5,
            "v": 0.0443,
            "k": 0.0003297
          }
        }
      ]
    },
    "pickup": {
      "bg": "routine_kindergarten_pickup_bg",
      "tilt": 0.866,
      "pieces": [
        {
          "id": "teacher",
          "art": "routine_kindergarten_pickup_teacher",
          "u": 0.2439,
          "v": 0.3811,
          "w": 0.1714,
          "h": 0.309,
          "order": 0,
          "shadow": {
            "art": "routine_kindergarten_pickup_teacher_shadow",
            "u": 0.2524,
            "v": 0.3646,
            "w": 0.1709,
            "h": 0.0339
          },
          "doll": {
            "id": "elephant",
            "u": 0.2438,
            "v": 0.3818,
            "k": 0.0002258
          }
        },
        {
          "id": "pal1",
          "art": "routine_kindergarten_pickup_pal1_monkey",
          "u": 0.7268,
          "v": 0.375,
          "w": 0.1235,
          "h": 0.23,
          "order": 1,
          "shadow": {
            "art": "routine_kindergarten_pickup_pal1_shadow",
            "u": 0.7329,
            "v": 0.3602,
            "w": 0.1221,
            "h": 0.0339
          },
          "cast": {
            "monkey": {
              "art": "routine_kindergarten_pickup_pal1_monkey",
              "u": 0.7268,
              "v": 0.375,
              "w": 0.1235,
              "h": 0.23,
              "doll": {
                "id": "monkey",
                "u": 0.7269,
                "v": 0.3772,
                "k": 0.0001771
              }
            },
            "koala": {
              "art": "routine_kindergarten_pickup_pal1_koala",
              "u": 0.7273,
              "v": 0.3759,
              "w": 0.1353,
              "h": 0.2405,
              "doll": {
                "id": "koala",
                "u": 0.7269,
                "v": 0.3772,
                "k": 0.0001771
              }
            },
            "squirrel": {
              "art": "routine_kindergarten_pickup_pal1_squirrel",
              "u": 0.741,
              "v": 0.3767,
              "w": 0.1187,
              "h": 0.2309,
              "doll": {
                "id": "squirrel",
                "u": 0.7269,
                "v": 0.3772,
                "k": 0.0001695
              }
            }
          },
          "doll": {
            "id": "monkey",
            "u": 0.7269,
            "v": 0.3772,
            "k": 0.0001771
          }
        },
        {
          "id": "bear",
          "art": "routine_kindergarten_pickup_bear",
          "u": 0.4285,
          "v": 0.2543,
          "w": 0.1177,
          "h": 0.2665,
          "order": 2,
          "shadow": {
            "art": "routine_kindergarten_pickup_bear_shadow",
            "u": 0.4346,
            "v": 0.2378,
            "w": 0.1172,
            "h": 0.0347
          },
          "doll": {
            "id": "bear",
            "u": 0.4286,
            "v": 0.2551,
            "k": 0.0001949,
            "wear": [
              "pack",
              "cap"
            ]
          }
        },
        {
          "id": "dad",
          "art": "routine_kindergarten_pickup_dad",
          "u": 0.5715,
          "v": 0.2448,
          "w": 0.1548,
          "h": 0.3377,
          "order": 3,
          "shadow": {
            "art": "routine_kindergarten_pickup_dad_shadow",
            "u": 0.5791,
            "v": 0.2274,
            "w": 0.1543,
            "h": 0.0356
          },
          "doll": {
            "id": "dad",
            "u": 0.5716,
            "v": 0.2453,
            "k": 0.0002579
          }
        },
        {
          "id": "pal2",
          "art": "routine_kindergarten_pickup_pal2_cat",
          "u": 0.3259,
          "v": 0.184,
          "w": 0.0952,
          "h": 0.2309,
          "order": 4,
          "shadow": {
            "art": "routine_kindergarten_pickup_pal2_shadow",
            "u": 0.3308,
            "v": 0.1675,
            "w": 0.0952,
            "h": 0.0365
          },
          "cast": {
            "cat": {
              "art": "routine_kindergarten_pickup_pal2_cat",
              "u": 0.3259,
              "v": 0.184,
              "w": 0.0952,
              "h": 0.2309,
              "doll": {
                "id": "cat",
                "u": 0.3232,
                "v": 0.1857,
                "k": 0.0001708
              }
            },
            "pig": {
              "art": "routine_kindergarten_pickup_pal2_pig",
              "u": 0.3235,
              "v": 0.184,
              "w": 0.105,
              "h": 0.2483,
              "doll": {
                "id": "pig",
                "u": 0.3232,
                "v": 0.1857,
                "k": 0.0001866
              }
            },
            "deer": {
              "art": "routine_kindergarten_pickup_pal2_deer",
              "u": 0.3232,
              "v": 0.184,
              "w": 0.1367,
              "h": 0.2656,
              "doll": {
                "id": "deer",
                "u": 0.3232,
                "v": 0.1857,
                "k": 0.0001866
              }
            }
          },
          "doll": {
            "id": "cat",
            "u": 0.3232,
            "v": 0.1857,
            "k": 0.0001708
          }
        },
        {
          "id": "pal3",
          "art": "routine_kindergarten_pickup_pal3_hippo",
          "u": 0.6672,
          "v": 0.1649,
          "w": 0.103,
          "h": 0.2604,
          "order": 5,
          "shadow": {
            "art": "routine_kindergarten_pickup_pal3_shadow",
            "u": 0.6724,
            "v": 0.1476,
            "w": 0.1025,
            "h": 0.0356
          },
          "cast": {
            "hippo": {
              "art": "routine_kindergarten_pickup_pal3_hippo",
              "u": 0.6672,
              "v": 0.1649,
              "w": 0.103,
              "h": 0.2604,
              "doll": {
                "id": "hippo",
                "u": 0.6673,
                "v": 0.1654,
                "k": 0.0001956
              }
            },
            "raccoon": {
              "art": "routine_kindergarten_pickup_pal3_raccoon",
              "u": 0.6758,
              "v": 0.1649,
              "w": 0.1143,
              "h": 0.2431,
              "doll": {
                "id": "raccoon",
                "u": 0.6673,
                "v": 0.1654,
                "k": 0.0001837
              }
            },
            "dog": {
              "art": "routine_kindergarten_pickup_pal3_dog",
              "u": 0.6677,
              "v": 0.1632,
              "w": 0.1245,
              "h": 0.2439,
              "doll": {
                "id": "dog",
                "u": 0.6673,
                "v": 0.1654,
                "k": 0.0001877
              }
            },
            "fox": {
              "art": "routine_kindergarten_pickup_pal3_fox",
              "u": 0.676,
              "v": 0.1641,
              "w": 0.1255,
              "h": 0.2656,
              "doll": {
                "id": "fox",
                "u": 0.6673,
                "v": 0.1654,
                "k": 0.0001877
              }
            }
          },
          "doll": {
            "id": "hippo",
            "u": 0.6673,
            "v": 0.1654,
            "k": 0.0001956
          }
        },
        {
          "id": "bus",
          "art": "routine_kindergarten_pickup_bus",
          "u": 0.4783,
          "v": 0.0365,
          "w": 0.2417,
          "h": 0.1884,
          "order": 6,
          "shadow": {
            "art": "routine_kindergarten_pickup_bus_shadow",
            "u": 0.4907,
            "v": 0.02,
            "w": 0.2412,
            "h": 0.0373
          }
        }
      ],
      "tone": [
        0.9887,
        0.0525,
        0.0257,
        0.0366,
        0.9783,
        0.0213,
        0.0206,
        0.0039,
        0.9567
      ]
    },
    "class": {
      "bg": "routine_kindergarten_class_bg",
      "tilt": 0.766,
      "pieces": [
        {
          "id": "hook",
          "art": "routine_kindergarten_class_hook",
          "u": 0.2522,
          "v": 0.5894,
          "w": 0.145,
          "h": 0.2118,
          "order": 0,
          "shadow": {
            "art": "routine_kindergarten_class_hook_shadow",
            "u": 0.2595,
            "v": 0.5703,
            "w": 0.145,
            "h": 0.0408
          },
          "alts": {
            "on": {
              "art": "routine_kindergarten_class_hook_on",
              "u": 0.2522,
              "v": 0.5894,
              "w": 0.145,
              "h": 0.2118
            }
          }
        },
        {
          "id": "sink",
          "art": "routine_kindergarten_class_sink",
          "u": 0.4207,
          "v": 0.5799,
          "w": 0.1284,
          "h": 0.2075,
          "order": 1,
          "shadow": {
            "art": "routine_kindergarten_class_sink_shadow",
            "u": 0.427,
            "v": 0.5599,
            "w": 0.1284,
            "h": 0.0408
          }
        },
        {
          "id": "gear1",
          "art": "routine_kindergarten_class_gear1",
          "u": 0.5869,
          "v": 0.6267,
          "w": 0.1182,
          "h": 0.1554,
          "order": 2
        },
        {
          "id": "gear2",
          "art": "routine_kindergarten_class_gear2",
          "u": 0.6689,
          "v": 0.704,
          "w": 0.0898,
          "h": 0.1224,
          "order": 3
        },
        {
          "id": "pal1",
          "art": "routine_kindergarten_class_pal1_monkey",
          "u": 0.6165,
          "v": 0.3924,
          "w": 0.1216,
          "h": 0.2005,
          "order": 4,
          "shadow": {
            "art": "routine_kindergarten_class_pal1_shadow",
            "u": 0.6226,
            "v": 0.3733,
            "w": 0.1211,
            "h": 0.0425
          },
          "cast": {
            "monkey": {
              "art": "routine_kindergarten_class_pal1_monkey",
              "u": 0.6165,
              "v": 0.3924,
              "w": 0.1216,
              "h": 0.2005,
              "doll": {
                "id": "monkey",
                "u": 0.6167,
                "v": 0.3944,
                "k": 0.0001746
              }
            },
            "hippo": {
              "art": "routine_kindergarten_class_pal1_hippo",
              "u": 0.6167,
              "v": 0.3941,
              "w": 0.0957,
              "h": 0.2144,
              "doll": {
                "id": "hippo",
                "u": 0.6167,
                "v": 0.3944,
                "k": 0.000182
              }
            },
            "cow": {
              "art": "routine_kindergarten_class_pal1_cow",
              "u": 0.6167,
              "v": 0.3932,
              "w": 0.1348,
              "h": 0.2257,
              "doll": {
                "id": "cow",
                "u": 0.6167,
                "v": 0.3944,
                "k": 0.000182
              }
            },
            "fox": {
              "art": "routine_kindergarten_class_pal1_fox",
              "u": 0.6248,
              "v": 0.3932,
              "w": 0.1167,
              "h": 0.2188,
              "doll": {
                "id": "fox",
                "u": 0.6167,
                "v": 0.3944,
                "k": 0.0001746
              }
            },
            "squirrel": {
              "art": "routine_kindergarten_class_pal1_squirrel",
              "u": 0.6306,
              "v": 0.3932,
              "w": 0.1167,
              "h": 0.2023,
              "doll": {
                "id": "squirrel",
                "u": 0.6167,
                "v": 0.3944,
                "k": 0.0001671
              }
            }
          },
          "doll": {
            "id": "monkey",
            "u": 0.6167,
            "v": 0.3944,
            "k": 0.0001746
          }
        },
        {
          "id": "teacher",
          "art": "routine_kindergarten_class_teacher",
          "u": 0.7534,
          "v": 0.388,
          "w": 0.1689,
          "h": 0.2708,
          "order": 5,
          "shadow": {
            "art": "routine_kindergarten_class_teacher_shadow",
            "u": 0.7617,
            "v": 0.3672,
            "w": 0.1689,
            "h": 0.0434
          },
          "doll": {
            "id": "elephant",
            "u": 0.7532,
            "v": 0.3887,
            "k": 0.0002231
          }
        },
        {
          "id": "bear",
          "art": "routine_kindergarten_class_bear",
          "u": 0.4363,
          "v": 0.3533,
          "w": 0.1128,
          "h": 0.2266,
          "order": 6,
          "shadow": {
            "art": "routine_kindergarten_class_bear_shadow",
            "u": 0.4421,
            "v": 0.3325,
            "w": 0.1128,
            "h": 0.0434
          },
          "doll": {
            "id": "bear",
            "u": 0.4363,
            "v": 0.3544,
            "k": 0.0001872,
            "wear": [
              "cap"
            ]
          }
        },
        {
          "id": "blocks",
          "art": "routine_kindergarten_class_blocks",
          "u": 0.2673,
          "v": 0.2951,
          "w": 0.1909,
          "h": 0.1363,
          "order": 7,
          "shadow": {
            "art": "routine_kindergarten_class_blocks_shadow",
            "u": 0.2769,
            "v": 0.2743,
            "w": 0.1904,
            "h": 0.0434
          },
          "alts": {
            "block_a": {
              "art": "routine_kindergarten_class_blocks_block_a",
              "u": 0.2673,
              "v": 0.2951,
              "w": 0.062,
              "h": 0.0469
            },
            "block_b": {
              "art": "routine_kindergarten_class_blocks_block_b",
              "u": 0.2673,
              "v": 0.2951,
              "w": 0.062,
              "h": 0.0469
            },
            "block_c": {
              "art": "routine_kindergarten_class_blocks_block_c",
              "u": 0.2673,
              "v": 0.2951,
              "w": 0.062,
              "h": 0.0469
            }
          }
        },
        {
          "id": "xylo",
          "art": "routine_kindergarten_class_xylo",
          "u": 0.5857,
          "v": 0.2352,
          "w": 0.2114,
          "h": 0.1571,
          "order": 8,
          "shadow": {
            "art": "routine_kindergarten_class_xylo_shadow",
            "u": 0.5962,
            "v": 0.2144,
            "w": 0.2109,
            "h": 0.0443
          }
        }
      ]
    },
    "pe": {
      "bg": "routine_kindergarten_pe_bg",
      "tilt": 0.866,
      "pieces": [
        {
          "id": "teacher",
          "art": "routine_kindergarten_pe_teacher",
          "u": 0.2366,
          "v": 0.4774,
          "w": 0.1665,
          "h": 0.3012,
          "order": 0,
          "shadow": {
            "art": "routine_kindergarten_pe_teacher_shadow",
            "u": 0.2451,
            "v": 0.4618,
            "w": 0.166,
            "h": 0.033
          },
          "doll": {
            "id": "elephant",
            "u": 0.2365,
            "v": 0.4787,
            "k": 0.0002196
          }
        },
        {
          "id": "beam",
          "art": "routine_kindergarten_pe_beam",
          "u": 0.5627,
          "v": 0.4731,
          "w": 0.2837,
          "h": 0.1675,
          "order": 1,
          "shadow": {
            "art": "routine_kindergarten_pe_beam_shadow",
            "u": 0.5769,
            "v": 0.4583,
            "w": 0.2837,
            "h": 0.033
          }
        },
        {
          "id": "hoop",
          "art": "routine_kindergarten_pe_hoop",
          "u": 0.363,
          "v": 0.4071,
          "w": 0.23,
          "h": 0.1432,
          "order": 2
        },
        {
          "id": "cones",
          "art": "routine_kindergarten_pe_cones",
          "u": 0.7041,
          "v": 0.349,
          "w": 0.1631,
          "h": 0.1615,
          "order": 3,
          "shadow": {
            "art": "routine_kindergarten_pe_cones_shadow",
            "u": 0.7122,
            "v": 0.3325,
            "w": 0.1626,
            "h": 0.0347
          }
        },
        {
          "id": "pal2",
          "art": "routine_kindergarten_pe_pal2_rabbit",
          "u": 0.2407,
          "v": 0.224,
          "w": 0.1055,
          "h": 0.3186,
          "order": 4,
          "shadow": {
            "art": "routine_kindergarten_pe_pal2_shadow",
            "u": 0.2456,
            "v": 0.2083,
            "w": 0.1045,
            "h": 0.0347
          },
          "cast": {
            "rabbit": {
              "art": "routine_kindergarten_pe_pal2_rabbit",
              "u": 0.2407,
              "v": 0.224,
              "w": 0.1055,
              "h": 0.3186,
              "doll": {
                "id": "rabbit",
                "u": 0.2402,
                "v": 0.2257,
                "k": 0.0001964
              }
            },
            "lion": {
              "art": "routine_kindergarten_pe_pal2_lion",
              "u": 0.2402,
              "v": 0.224,
              "w": 0.1338,
              "h": 0.2708,
              "doll": {
                "id": "lion",
                "u": 0.2402,
                "v": 0.2257,
                "k": 0.0001925
              }
            },
            "cow": {
              "art": "routine_kindergarten_pe_pal2_cow",
              "u": 0.2402,
              "v": 0.2248,
              "w": 0.1426,
              "h": 0.2691,
              "doll": {
                "id": "cow",
                "u": 0.2402,
                "v": 0.2257,
                "k": 0.0001925
              }
            },
            "frog": {
              "art": "routine_kindergarten_pe_pal2_frog",
              "u": 0.2402,
              "v": 0.2248,
              "w": 0.0947,
              "h": 0.2413,
              "doll": {
                "id": "frog",
                "u": 0.2402,
                "v": 0.2257,
                "k": 0.0001768
              }
            }
          },
          "doll": {
            "id": "rabbit",
            "u": 0.2402,
            "v": 0.2257,
            "k": 0.0001964
          }
        },
        {
          "id": "bear",
          "art": "routine_kindergarten_pe_bear",
          "u": 0.4583,
          "v": 0.1693,
          "w": 0.1206,
          "h": 0.2734,
          "order": 5,
          "shadow": {
            "art": "routine_kindergarten_pe_bear_shadow",
            "u": 0.4644,
            "v": 0.1528,
            "w": 0.1201,
            "h": 0.0356
          },
          "doll": {
            "id": "bear",
            "u": 0.4582,
            "v": 0.1705,
            "k": 0.0001994,
            "wear": [
              "cap"
            ]
          }
        },
        {
          "id": "pal1",
          "art": "routine_kindergarten_pe_pal1_dog",
          "u": 0.6365,
          "v": 0.1632,
          "w": 0.1245,
          "h": 0.2439,
          "order": 6,
          "shadow": {
            "art": "routine_kindergarten_pe_pal1_shadow",
            "u": 0.6423,
            "v": 0.1476,
            "w": 0.1235,
            "h": 0.0356
          },
          "cast": {
            "dog": {
              "art": "routine_kindergarten_pe_pal1_dog",
              "u": 0.6365,
              "v": 0.1632,
              "w": 0.1245,
              "h": 0.2439,
              "doll": {
                "id": "dog",
                "u": 0.6359,
                "v": 0.1654,
                "k": 0.0001877
              }
            },
            "penguin": {
              "art": "routine_kindergarten_pe_pal1_penguin",
              "u": 0.636,
              "v": 0.1641,
              "w": 0.0962,
              "h": 0.2318,
              "doll": {
                "id": "penguin",
                "u": 0.6359,
                "v": 0.1654,
                "k": 0.0001797
              }
            },
            "fox": {
              "art": "routine_kindergarten_pe_pal1_fox",
              "u": 0.6448,
              "v": 0.1641,
              "w": 0.1255,
              "h": 0.2656,
              "doll": {
                "id": "fox",
                "u": 0.6359,
                "v": 0.1654,
                "k": 0.0001877
              }
            },
            "raccoon": {
              "art": "routine_kindergarten_pe_pal1_raccoon",
              "u": 0.644,
              "v": 0.1649,
              "w": 0.1143,
              "h": 0.2431,
              "doll": {
                "id": "raccoon",
                "u": 0.6359,
                "v": 0.1654,
                "k": 0.0001837
              }
            }
          },
          "doll": {
            "id": "dog",
            "u": 0.6359,
            "v": 0.1654,
            "k": 0.0001877
          }
        },
        {
          "id": "ball",
          "art": "routine_kindergarten_pe_ball",
          "u": 0.3284,
          "v": 0.059,
          "w": 0.1294,
          "h": 0.2005,
          "order": 7,
          "shadow": {
            "art": "routine_kindergarten_pe_ball_shadow",
            "u": 0.3347,
            "v": 0.0417,
            "w": 0.1284,
            "h": 0.0373
          }
        }
      ]
    },
    "pets": {
      "bg": "routine_kindergarten_pets_bg",
      "tilt": 0.866,
      "pieces": [
        {
          "id": "bunny",
          "art": "routine_kindergarten_pets_bunny",
          "u": 0.3401,
          "v": 0.388,
          "w": 0.1489,
          "h": 0.2491,
          "order": 0,
          "shadow": {
            "art": "routine_kindergarten_pets_bunny_shadow",
            "u": 0.3477,
            "v": 0.3724,
            "w": 0.1484,
            "h": 0.0356
          },
          "doll": {
            "id": "bunnypet",
            "u": 0.3351,
            "v": 0.3901,
            "k": 0.0001968
          }
        },
        {
          "id": "sheep",
          "art": "routine_kindergarten_pets_sheep",
          "u": 0.512,
          "v": 0.3889,
          "w": 0.1841,
          "h": 0.1997,
          "order": 1,
          "shadow": {
            "art": "routine_kindergarten_pets_sheep_shadow",
            "u": 0.5215,
            "v": 0.3724,
            "w": 0.1836,
            "h": 0.0356
          },
          "doll": {
            "id": "sheep",
            "u": 0.5,
            "v": 0.3901,
            "k": 0.0001968
          }
        },
        {
          "id": "chicken",
          "art": "routine_kindergarten_pets_chicken",
          "u": 0.7283,
          "v": 0.3889,
          "w": 0.1479,
          "h": 0.217,
          "order": 2,
          "shadow": {
            "art": "routine_kindergarten_pets_chicken_shadow",
            "u": 0.7361,
            "v": 0.3724,
            "w": 0.1479,
            "h": 0.0356
          },
          "doll": {
            "id": "chicken",
            "u": 0.7216,
            "v": 0.3901,
            "k": 0.0001968
          }
        },
        {
          "id": "bear",
          "art": "routine_kindergarten_pets_bear",
          "u": 0.2173,
          "v": 0.2569,
          "w": 0.123,
          "h": 0.2795,
          "order": 3,
          "shadow": {
            "art": "routine_kindergarten_pets_bear_shadow",
            "u": 0.2234,
            "v": 0.2396,
            "w": 0.1226,
            "h": 0.0365
          },
          "doll": {
            "id": "bear",
            "u": 0.2172,
            "v": 0.2581,
            "k": 0.0002038,
            "wear": [
              "cap"
            ]
          }
        },
        {
          "id": "carrot",
          "art": "routine_kindergarten_pets_carrot",
          "u": 0.3804,
          "v": 0.1693,
          "w": 0.0811,
          "h": 0.2457,
          "order": 4,
          "shadow": {
            "art": "routine_kindergarten_pets_carrot_shadow",
            "u": 0.384,
            "v": 0.151,
            "w": 0.0796,
            "h": 0.0373
          }
        },
        {
          "id": "corn",
          "art": "routine_kindergarten_pets_corn",
          "u": 0.6641,
          "v": 0.1675,
          "w": 0.1064,
          "h": 0.217,
          "order": 5,
          "shadow": {
            "art": "routine_kindergarten_pets_corn_shadow",
            "u": 0.6692,
            "v": 0.151,
            "w": 0.105,
            "h": 0.0373
          }
        },
        {
          "id": "grass",
          "art": "routine_kindergarten_pets_grass",
          "u": 0.5225,
          "v": 0.158,
          "w": 0.1123,
          "h": 0.2335,
          "order": 6,
          "shadow": {
            "art": "routine_kindergarten_pets_grass_shadow",
            "u": 0.5276,
            "v": 0.1406,
            "w": 0.1108,
            "h": 0.0373
          }
        }
      ]
    },
    "nap": {
      "bg": "routine_kindergarten_nap_bg",
      "tilt": 0.766,
      "pieces": [
        {
          "id": "curtain",
          "art": "routine_kindergarten_nap_curtain",
          "u": 0.4226,
          "v": 0.7335,
          "w": 0.2749,
          "h": 0.23,
          "order": 0,
          "alts": {
            "on": {
              "art": "routine_kindergarten_nap_curtain_on",
              "u": 0.4226,
              "v": 0.7335,
              "w": 0.2749,
              "h": 0.23
            }
          }
        },
        {
          "id": "pillow",
          "art": "routine_kindergarten_nap_pillow",
          "u": 0.2202,
          "v": 0.5156,
          "w": 0.1094,
          "h": 0.1363,
          "order": 1,
          "shadow": {
            "art": "routine_kindergarten_nap_pillow_shadow",
            "u": 0.2256,
            "v": 0.4957,
            "w": 0.1094,
            "h": 0.0417
          }
        },
        {
          "id": "lamp",
          "art": "routine_kindergarten_nap_lamp",
          "u": 0.6814,
          "v": 0.4991,
          "w": 0.0864,
          "h": 0.27,
          "order": 2,
          "shadow": {
            "art": "routine_kindergarten_nap_lamp_shadow",
            "u": 0.6853,
            "v": 0.4792,
            "w": 0.0854,
            "h": 0.0417
          }
        },
        {
          "id": "bear",
          "art": "routine_kindergarten_nap_bear",
          "u": 0.3582,
          "v": 0.3307,
          "w": 0.2153,
          "h": 0.1493,
          "order": 3,
          "shadow": {
            "art": "routine_kindergarten_nap_bear_shadow",
            "u": 0.3694,
            "v": 0.309,
            "w": 0.2153,
            "h": 0.0443
          },
          "doll": {
            "id": "bearsleep",
            "u": 0.3597,
            "v": 0.3312,
            "k": 0.000188
          }
        },
        {
          "id": "pal1",
          "art": "routine_kindergarten_nap_pal1_rabbit",
          "u": 0.6375,
          "v": 0.3307,
          "w": 0.2192,
          "h": 0.1727,
          "order": 4,
          "shadow": {
            "art": "routine_kindergarten_nap_pal1_shadow",
            "u": 0.6484,
            "v": 0.309,
            "w": 0.2188,
            "h": 0.0443
          },
          "cast": {
            "rabbit": {
              "art": "routine_kindergarten_nap_pal1_rabbit",
              "u": 0.6375,
              "v": 0.3307,
              "w": 0.2192,
              "h": 0.1727,
              "doll": {
                "id": "rabbitsleep",
                "u": 0.6403,
                "v": 0.3312,
                "k": 0.000188
              }
            },
            "koala": {
              "art": "routine_kindergarten_nap_pal1_koala",
              "u": 0.6375,
              "v": 0.3299,
              "w": 0.2192,
              "h": 0.1571,
              "doll": {
                "id": "koalasleep",
                "u": 0.6403,
                "v": 0.3312,
                "k": 0.000188
              }
            },
            "pig": {
              "art": "routine_kindergarten_nap_pal1_pig",
              "u": 0.6379,
              "v": 0.3299,
              "w": 0.2173,
              "h": 0.1458,
              "doll": {
                "id": "pigsleep",
                "u": 0.6403,
                "v": 0.3312,
                "k": 0.000188
              }
            },
            "cow": {
              "art": "routine_kindergarten_nap_pal1_cow",
              "u": 0.6375,
              "v": 0.3307,
              "w": 0.2192,
              "h": 0.1571,
              "doll": {
                "id": "cowsleep",
                "u": 0.6403,
                "v": 0.3312,
                "k": 0.000188
              }
            },
            "dog": {
              "art": "routine_kindergarten_nap_pal1_dog",
              "u": 0.6392,
              "v": 0.3299,
              "w": 0.2148,
              "h": 0.1467,
              "doll": {
                "id": "dogsleep",
                "u": 0.6403,
                "v": 0.3312,
                "k": 0.000188
              }
            }
          },
          "doll": {
            "id": "rabbitsleep",
            "u": 0.6403,
            "v": 0.3312,
            "k": 0.000188
          }
        },
        {
          "id": "nightlight",
          "art": "routine_kindergarten_nap_nightlight",
          "u": 0.5,
          "v": 0.1493,
          "w": 0.0986,
          "h": 0.1597,
          "order": 5,
          "shadow": {
            "art": "routine_kindergarten_nap_nightlight_shadow",
            "u": 0.5051,
            "v": 0.1276,
            "w": 0.0981,
            "h": 0.0451
          }
        }
      ],
      "tone": [
        0.8476,
        0.0658,
        0.0066,
        0.0196,
        0.8938,
        0.0066,
        0.0196,
        0.0658,
        0.8346
      ]
    },
    "play": {
      "bg": "routine_kindergarten_play_bg",
      "tilt": 0.866,
      "pieces": [
        {
          "id": "slide",
          "art": "routine_kindergarten_play_slide",
          "u": 0.2966,
          "v": 0.4583,
          "w": 0.269,
          "h": 0.3906,
          "order": 0,
          "shadow": {
            "art": "routine_kindergarten_play_slide_shadow",
            "u": 0.3105,
            "v": 0.4436,
            "w": 0.2695,
            "h": 0.0313
          }
        },
        {
          "id": "swing",
          "art": "routine_kindergarten_play_swing",
          "u": 0.6106,
          "v": 0.4583,
          "w": 0.2759,
          "h": 0.3194,
          "order": 1,
          "shadow": {
            "art": "routine_kindergarten_play_swing_shadow",
            "u": 0.6248,
            "v": 0.4436,
            "w": 0.2759,
            "h": 0.0313
          },
          "doll": {
            "id": "swing",
            "u": 0.6105,
            "v": 0.4591,
            "k": 0.0002197
          }
        },
        {
          "id": "sandbox",
          "art": "routine_kindergarten_play_sandbox",
          "u": 0.5005,
          "v": 0.2969,
          "w": 0.1602,
          "h": 0.1467,
          "order": 2,
          "shadow": {
            "art": "routine_kindergarten_play_sandbox_shadow",
            "u": 0.5083,
            "v": 0.2821,
            "w": 0.1592,
            "h": 0.033
          },
          "alts": {
            "castle": {
              "art": "routine_kindergarten_play_sandbox_castle",
              "u": 0.5002,
              "v": 0.2969,
              "w": 0.1792,
              "h": 0.2726
            },
            "flat": {
              "art": "routine_kindergarten_play_sandbox_flat",
              "u": 0.5,
              "v": 0.2969,
              "w": 0.1885,
              "h": 0.0512
            }
          }
        },
        {
          "id": "bear",
          "art": "routine_kindergarten_play_bear",
          "u": 0.2126,
          "v": 0.2656,
          "w": 0.1118,
          "h": 0.2543,
          "order": 3,
          "shadow": {
            "art": "routine_kindergarten_play_bear_shadow",
            "u": 0.2185,
            "v": 0.2491,
            "w": 0.1118,
            "h": 0.0339
          },
          "doll": {
            "id": "bear",
            "u": 0.2126,
            "v": 0.2662,
            "k": 0.000186,
            "wear": [
              "cap"
            ]
          }
        },
        {
          "id": "pal1",
          "art": "routine_kindergarten_play_pal1_cat",
          "u": 0.7751,
          "v": 0.2648,
          "w": 0.0894,
          "h": 0.2161,
          "order": 4,
          "shadow": {
            "art": "routine_kindergarten_play_pal1_shadow",
            "u": 0.7798,
            "v": 0.2491,
            "w": 0.0889,
            "h": 0.0339
          },
          "cast": {
            "cat": {
              "art": "routine_kindergarten_play_pal1_cat",
              "u": 0.7751,
              "v": 0.2648,
              "w": 0.0894,
              "h": 0.2161,
              "doll": {
                "id": "cat",
                "u": 0.7728,
                "v": 0.2662,
                "k": 0.00016
              }
            },
            "monkey": {
              "art": "routine_kindergarten_play_pal1_monkey",
              "u": 0.7727,
              "v": 0.2639,
              "w": 0.1216,
              "h": 0.2274,
              "doll": {
                "id": "monkey",
                "u": 0.7728,
                "v": 0.2662,
                "k": 0.0001749
              }
            },
            "deer": {
              "art": "routine_kindergarten_play_pal1_deer",
              "u": 0.7727,
              "v": 0.2648,
              "w": 0.1284,
              "h": 0.2491,
              "doll": {
                "id": "deer",
                "u": 0.7728,
                "v": 0.2662,
                "k": 0.0001749
              }
            },
            "hippo": {
              "art": "routine_kindergarten_play_pal1_hippo",
              "u": 0.7727,
              "v": 0.2656,
              "w": 0.0962,
              "h": 0.2431,
              "doll": {
                "id": "hippo",
                "u": 0.7728,
                "v": 0.2662,
                "k": 0.0001823
              }
            },
            "squirrel": {
              "art": "routine_kindergarten_play_pal1_squirrel",
              "u": 0.7866,
              "v": 0.2656,
              "w": 0.1172,
              "h": 0.2283,
              "doll": {
                "id": "squirrel",
                "u": 0.7728,
                "v": 0.2662,
                "k": 0.0001674
              }
            }
          },
          "doll": {
            "id": "cat",
            "u": 0.7728,
            "v": 0.2662,
            "k": 0.00016
          }
        },
        {
          "id": "bucket",
          "art": "routine_kindergarten_play_bucket",
          "u": 0.3875,
          "v": 0.2483,
          "w": 0.1079,
          "h": 0.1649,
          "order": 5,
          "shadow": {
            "art": "routine_kindergarten_play_bucket_shadow",
            "u": 0.3931,
            "v": 0.2326,
            "w": 0.1074,
            "h": 0.0339
          }
        },
        {
          "id": "shovel",
          "art": "routine_kindergarten_play_shovel",
          "u": 0.6125,
          "v": 0.2483,
          "w": 0.103,
          "h": 0.1753,
          "order": 6,
          "shadow": {
            "art": "routine_kindergarten_play_shovel_shadow",
            "u": 0.6177,
            "v": 0.2326,
            "w": 0.1025,
            "h": 0.0339
          }
        }
      ]
    },
    "snack": {
      "bg": "routine_kindergarten_snack_bg",
      "tilt": 0.766,
      "pieces": [
        {
          "id": "rice",
          "art": "routine_kindergarten_snack_rice",
          "u": 0.2532,
          "v": 0.6988,
          "w": 0.1099,
          "h": 0.1285,
          "order": 0
        },
        {
          "id": "noodle",
          "art": "routine_kindergarten_snack_noodle",
          "u": 0.3647,
          "v": 0.6988,
          "w": 0.1143,
          "h": 0.1441,
          "order": 1
        },
        {
          "id": "veg",
          "art": "routine_kindergarten_snack_veg",
          "u": 0.4771,
          "v": 0.6997,
          "w": 0.1338,
          "h": 0.1354,
          "order": 2
        },
        {
          "id": "teacher",
          "art": "routine_kindergarten_snack_teacher",
          "u": 0.6401,
          "v": 0.553,
          "w": 0.2021,
          "h": 0.3229,
          "order": 3,
          "shadow": {
            "art": "routine_kindergarten_snack_teacher_shadow",
            "u": 0.6504,
            "v": 0.5278,
            "w": 0.2021,
            "h": 0.0512
          },
          "doll": {
            "id": "elephant",
            "u": 0.64,
            "v": 0.5533,
            "k": 0.0002672
          }
        },
        {
          "id": "bear",
          "art": "routine_kindergarten_snack_bear",
          "u": 0.228,
          "v": 0.2543,
          "w": 0.1387,
          "h": 0.3229,
          "order": 4,
          "shadow": {
            "art": "routine_kindergarten_snack_bear_shadow",
            "u": 0.2349,
            "v": 0.2283,
            "w": 0.1387,
            "h": 0.0538
          },
          "doll": {
            "id": "bearseat",
            "u": 0.2278,
            "v": 0.2554,
            "k": 0.0002336,
            "wear": [
              "cap"
            ]
          }
        },
        {
          "id": "pal1",
          "art": "routine_kindergarten_snack_pal1_cat",
          "u": 0.7576,
          "v": 0.2543,
          "w": 0.1167,
          "h": 0.2743,
          "order": 5,
          "shadow": {
            "art": "routine_kindergarten_snack_pal1_shadow",
            "u": 0.7634,
            "v": 0.2283,
            "w": 0.1167,
            "h": 0.0538
          },
          "cast": {
            "cat": {
              "art": "routine_kindergarten_snack_pal1_cat",
              "u": 0.7576,
              "v": 0.2543,
              "w": 0.1167,
              "h": 0.2743,
              "doll": {
                "id": "catseat",
                "u": 0.7569,
                "v": 0.2554,
                "k": 0.0002009
              }
            },
            "frog": {
              "art": "routine_kindergarten_snack_pal1_frog",
              "u": 0.7568,
              "v": 0.2543,
              "w": 0.1201,
              "h": 0.2908,
              "doll": {
                "id": "frogseat",
                "u": 0.7569,
                "v": 0.2554,
                "k": 0.0002102
              }
            },
            "raccoon": {
              "art": "routine_kindergarten_snack_pal1_raccoon",
              "u": 0.7642,
              "v": 0.2543,
              "w": 0.1387,
              "h": 0.2891,
              "doll": {
                "id": "raccoonseat",
                "u": 0.7569,
                "v": 0.2554,
                "k": 0.0002149
              }
            },
            "penguin": {
              "art": "routine_kindergarten_snack_pal1_penguin",
              "u": 0.7568,
              "v": 0.2552,
              "w": 0.1201,
              "h": 0.276,
              "doll": {
                "id": "penguinseat",
                "u": 0.7569,
                "v": 0.2554,
                "k": 0.0002102
              }
            },
            "lion": {
              "art": "routine_kindergarten_snack_pal1_lion",
              "u": 0.7571,
              "v": 0.2543,
              "w": 0.1567,
              "h": 0.3229,
              "doll": {
                "id": "lionseat",
                "u": 0.7569,
                "v": 0.2554,
                "k": 0.0002289
              }
            }
          },
          "doll": {
            "id": "catseat",
            "u": 0.7569,
            "v": 0.2554,
            "k": 0.0002009
          }
        },
        {
          "id": "milk",
          "art": "routine_kindergarten_snack_milk",
          "u": 0.5,
          "v": 0.3733,
          "w": 0.0811,
          "h": 0.1745,
          "order": 6
        },
        {
          "id": "napkin",
          "art": "routine_kindergarten_snack_napkin",
          "u": 0.6133,
          "v": 0.3724,
          "w": 0.1035,
          "h": 0.1441,
          "order": 7
        },
        {
          "id": "fruit",
          "art": "routine_kindergarten_snack_fruit",
          "u": 0.3838,
          "v": 0.3733,
          "w": 0.1406,
          "h": 0.1458,
          "order": 8,
          "alts": {
            "empty": {
              "art": "routine_kindergarten_snack_fruit_empty",
              "u": 0.3838,
              "v": 0.3733,
              "w": 0.1406,
              "h": 0.0286
            }
          }
        }
      ]
    }
  },
  "care": {
    "doctor": {
      "bg": "routine_care_doctor_bg",
      "tilt": 0.766,
      "pieces": [],
      "slots": [
        {
          "u": 0.6355,
          "v": 0.4361,
          "w": 0.1213,
          "h": 0.2355
        },
        {
          "u": 0.7708,
          "v": 0.4361,
          "w": 0.1213,
          "h": 0.2355
        },
        {
          "u": 0.6355,
          "v": 0.1721,
          "w": 0.1213,
          "h": 0.2355
        },
        {
          "u": 0.7708,
          "v": 0.1721,
          "w": 0.1213,
          "h": 0.2355
        }
      ],
      "bear": [
        0.135,
        0.06,
        0.535,
        0.771
      ]
    },
    "dentist": {
      "bg": "routine_care_dentist_bg",
      "tilt": 0.766,
      "pieces": [],
      "slots": [
        {
          "u": 0.6355,
          "v": 0.4361,
          "w": 0.1213,
          "h": 0.2355
        },
        {
          "u": 0.7708,
          "v": 0.4361,
          "w": 0.1213,
          "h": 0.2355
        },
        {
          "u": 0.6355,
          "v": 0.1721,
          "w": 0.1213,
          "h": 0.2355
        },
        {
          "u": 0.7708,
          "v": 0.1721,
          "w": 0.1213,
          "h": 0.2355
        }
      ],
      "bear": [
        0.135,
        0.06,
        0.535,
        0.771
      ]
    },
    "hair": {
      "bg": "routine_care_hair_bg",
      "tilt": 0.766,
      "pieces": [],
      "slots": [
        {
          "u": 0.6355,
          "v": 0.4361,
          "w": 0.1213,
          "h": 0.2355
        },
        {
          "u": 0.7708,
          "v": 0.4361,
          "w": 0.1213,
          "h": 0.2355
        },
        {
          "u": 0.6355,
          "v": 0.1721,
          "w": 0.1213,
          "h": 0.2355
        },
        {
          "u": 0.7708,
          "v": 0.1721,
          "w": 0.1213,
          "h": 0.2355
        }
      ],
      "bear": [
        0.135,
        0.06,
        0.535,
        0.771
      ]
    },
    "bath": {
      "bg": "routine_care_bath_bg",
      "tilt": 0.766,
      "pieces": [
        {
          "id": "tub",
          "art": "routine_care_bath_tub",
          "u": 0.3347,
          "v": 0.1068,
          "w": 0.4702,
          "h": 0.2283,
          "order": 0,
          "shadow": {
            "art": "routine_care_bath_tub_shadow",
            "u": 0.3591,
            "v": 0.0686,
            "w": 0.4722,
            "h": 0.0764
          }
        }
      ],
      "slots": [
        {
          "u": 0.6355,
          "v": 0.4361,
          "w": 0.1213,
          "h": 0.2355
        },
        {
          "u": 0.7708,
          "v": 0.4361,
          "w": 0.1213,
          "h": 0.2355
        },
        {
          "u": 0.6355,
          "v": 0.1721,
          "w": 0.1213,
          "h": 0.2355
        },
        {
          "u": 0.7708,
          "v": 0.1721,
          "w": 0.1213,
          "h": 0.2355
        }
      ],
      "bear": [
        0.135,
        0.06,
        0.535,
        0.771
      ]
    }
  },
  "park": {
    "pond": {
      "bg": "routine_park_pond_bg",
      "tilt": 0.866,
      "pieces": [
        {
          "id": "turtle",
          "art": "routine_park_pond_turtle",
          "u": 0.2764,
          "v": 0.5938,
          "w": 0.1709,
          "h": 0.1727,
          "order": 0,
          "shadow": {
            "art": "routine_park_pond_turtle_shadow",
            "u": 0.2849,
            "v": 0.5781,
            "w": 0.1704,
            "h": 0.0339
          },
          "alts": {
            "on": {
              "art": "routine_park_pond_turtle_on",
              "u": 0.2764,
              "v": 0.5938,
              "w": 0.1709,
              "h": 0.1727,
              "doll": {
                "id": "turtle",
                "u": 0.2761,
                "v": 0.5952,
                "k": 0.0001859,
                "pose": "hide"
              }
            }
          },
          "doll": {
            "id": "turtle",
            "u": 0.2761,
            "v": 0.5952,
            "k": 0.0001859
          }
        },
        {
          "id": "frog",
          "art": "routine_park_pond_frog",
          "u": 0.7568,
          "v": 0.546,
          "w": 0.1689,
          "h": 0.1693,
          "order": 1,
          "doll": {
            "id": "pondfrog",
            "u": 0.7565,
            "v": 0.5482,
            "k": 0.0001884
          }
        },
        {
          "id": "lilypad",
          "art": "routine_park_pond_lilypad",
          "u": 0.4595,
          "v": 0.5339,
          "w": 0.2061,
          "h": 0.1563,
          "order": 2
        },
        {
          "id": "ducks",
          "art": "routine_park_pond_ducks",
          "u": 0.3013,
          "v": 0.4167,
          "w": 0.2363,
          "h": 0.1892,
          "order": 3,
          "doll": {
            "id": "ducks",
            "u": 0.2954,
            "v": 0.4182,
            "k": 0.0001953
          }
        },
        {
          "id": "fish",
          "art": "routine_park_pond_fish",
          "u": 0.4819,
          "v": 0.355,
          "w": 0.1611,
          "h": 0.2231,
          "order": 4,
          "doll": {
            "id": "fish",
            "u": 0.4818,
            "v": 0.3567,
            "k": 0.0001986
          }
        },
        {
          "id": "dad",
          "art": "routine_park_pond_dad",
          "u": 0.6199,
          "v": 0.237,
          "w": 0.1626,
          "h": 0.355,
          "order": 5,
          "shadow": {
            "art": "routine_park_pond_dad_shadow",
            "u": 0.6282,
            "v": 0.2196,
            "w": 0.1616,
            "h": 0.0365
          },
          "doll": {
            "id": "dad",
            "u": 0.6202,
            "v": 0.2377,
            "k": 0.0002705
          }
        },
        {
          "id": "mom",
          "art": "routine_park_pond_mom",
          "u": 0.7668,
          "v": 0.2318,
          "w": 0.1597,
          "h": 0.3438,
          "order": 6,
          "shadow": {
            "art": "routine_park_pond_mom_shadow",
            "u": 0.7747,
            "v": 0.2144,
            "w": 0.1587,
            "h": 0.0365
          },
          "doll": {
            "id": "mom",
            "u": 0.7659,
            "v": 0.2326,
            "k": 0.0002626
          }
        },
        {
          "id": "bear",
          "art": "routine_park_pond_bear",
          "u": 0.3132,
          "v": 0.1476,
          "w": 0.1265,
          "h": 0.2873,
          "order": 7,
          "shadow": {
            "art": "routine_park_pond_bear_shadow",
            "u": 0.3198,
            "v": 0.1302,
            "w": 0.126,
            "h": 0.0373
          },
          "doll": {
            "id": "bear",
            "u": 0.3134,
            "v": 0.1487,
            "k": 0.0002096,
            "wear": [
              "cap"
            ]
          }
        },
        {
          "id": "feed",
          "art": "routine_park_pond_feed",
          "u": 0.4834,
          "v": 0.1155,
          "w": 0.1016,
          "h": 0.1823,
          "order": 8,
          "shadow": {
            "art": "routine_park_pond_feed_shadow",
            "u": 0.4885,
            "v": 0.0972,
            "w": 0.1011,
            "h": 0.0382
          }
        }
      ]
    },
    "meadow": {
      "bg": "routine_park_meadow_bg",
      "tilt": 0.866,
      "pieces": [
        {
          "id": "kite",
          "art": "routine_park_meadow_kite",
          "u": 0.3367,
          "v": 0.5347,
          "w": 0.1294,
          "h": 0.342,
          "order": 0,
          "doll": {
            "id": "kite",
            "u": 0.3366,
            "v": 0.5352,
            "k": 0.0002555
          }
        },
        {
          "id": "ball",
          "art": "routine_park_meadow_ball",
          "u": 0.7815,
          "v": 0.4809,
          "w": 0.0981,
          "h": 0.1493,
          "order": 1,
          "shadow": {
            "art": "routine_park_meadow_ball_shadow",
            "u": 0.7861,
            "v": 0.4653,
            "w": 0.0967,
            "h": 0.0339
          }
        },
        {
          "id": "dog",
          "art": "routine_park_meadow_dog",
          "u": 0.5845,
          "v": 0.4714,
          "w": 0.167,
          "h": 0.1988,
          "order": 2,
          "shadow": {
            "art": "routine_park_meadow_dog_shadow",
            "u": 0.5925,
            "v": 0.4557,
            "w": 0.1665,
            "h": 0.0347
          },
          "doll": {
            "id": "dogpet",
            "u": 0.5806,
            "v": 0.4731,
            "k": 0.0001924
          }
        },
        {
          "id": "dad",
          "art": "routine_park_meadow_dad",
          "u": 0.2415,
          "v": 0.3021,
          "w": 0.1597,
          "h": 0.349,
          "order": 3,
          "shadow": {
            "art": "routine_park_meadow_dad_shadow",
            "u": 0.2495,
            "v": 0.2847,
            "w": 0.1592,
            "h": 0.0365
          },
          "doll": {
            "id": "dad",
            "u": 0.2416,
            "v": 0.3031,
            "k": 0.0002659
          }
        },
        {
          "id": "picnic",
          "art": "routine_park_meadow_picnic",
          "u": 0.7295,
          "v": 0.2656,
          "w": 0.1719,
          "h": 0.1997,
          "order": 4,
          "shadow": {
            "art": "routine_park_meadow_picnic_shadow",
            "u": 0.7383,
            "v": 0.2448,
            "w": 0.1719,
            "h": 0.0365
          },
          "alts": {
            "empty": {
              "art": "routine_park_meadow_picnic_empty",
              "u": 0.7295,
              "v": 0.2656,
              "w": 0.1719,
              "h": 0.0391
            }
          }
        },
        {
          "id": "bear",
          "art": "routine_park_meadow_bear",
          "u": 0.4089,
          "v": 0.2413,
          "w": 0.1235,
          "h": 0.2804,
          "order": 5,
          "shadow": {
            "art": "routine_park_meadow_bear_shadow",
            "u": 0.4153,
            "v": 0.2248,
            "w": 0.1226,
            "h": 0.0365
          },
          "doll": {
            "id": "bear",
            "u": 0.4089,
            "v": 0.2428,
            "k": 0.0002046,
            "wear": [
              "cap"
            ]
          }
        },
        {
          "id": "mom",
          "art": "routine_park_meadow_mom",
          "u": 0.5503,
          "v": 0.1641,
          "w": 0.1621,
          "h": 0.3498,
          "order": 6,
          "shadow": {
            "art": "routine_park_meadow_mom_shadow",
            "u": 0.5581,
            "v": 0.1458,
            "w": 0.1611,
            "h": 0.0373
          },
          "doll": {
            "id": "mom",
            "u": 0.5492,
            "v": 0.1647,
            "k": 0.0002672
          }
        },
        {
          "id": "bubbles",
          "art": "routine_park_meadow_bubbles",
          "u": 0.3374,
          "v": 0.0252,
          "w": 0.1504,
          "h": 0.2925,
          "order": 7,
          "shadow": {
            "art": "routine_park_meadow_bubbles_shadow",
            "u": 0.345,
            "v": 0.0078,
            "w": 0.1499,
            "h": 0.0391
          }
        }
      ]
    },
    "path": {
      "bg": "routine_park_path_bg",
      "tilt": 0.866,
      "pieces": [
        {
          "id": "bench",
          "art": "routine_park_path_bench",
          "u": 0.7375,
          "v": 0.4835,
          "w": 0.1782,
          "h": 0.1484,
          "order": 0,
          "shadow": {
            "art": "routine_park_path_bench_shadow",
            "u": 0.7468,
            "v": 0.4679,
            "w": 0.1782,
            "h": 0.0313
          }
        },
        {
          "id": "fountain",
          "art": "routine_park_path_fountain",
          "u": 0.5,
          "v": 0.4661,
          "w": 0.2207,
          "h": 0.2674,
          "order": 1,
          "shadow": {
            "art": "routine_park_path_fountain_shadow",
            "u": 0.5115,
            "v": 0.4514,
            "w": 0.2212,
            "h": 0.0321
          }
        },
        {
          "id": "tree",
          "art": "routine_park_path_tree",
          "u": 0.3057,
          "v": 0.3559,
          "w": 0.2754,
          "h": 0.5634,
          "order": 2,
          "shadow": {
            "art": "routine_park_path_tree_shadow",
            "u": 0.3198,
            "v": 0.3403,
            "w": 0.2754,
            "h": 0.033
          }
        },
        {
          "id": "birds",
          "art": "routine_park_path_birds",
          "u": 0.7297,
          "v": 0.329,
          "w": 0.2202,
          "h": 0.1424,
          "order": 3,
          "shadow": {
            "art": "routine_park_path_birds_shadow",
            "u": 0.741,
            "v": 0.3134,
            "w": 0.2202,
            "h": 0.033
          },
          "doll": {
            "id": "birdpair",
            "u": 0.7295,
            "v": 0.33,
            "k": 0.0001826
          }
        },
        {
          "id": "bear",
          "art": "routine_park_path_bear",
          "u": 0.4607,
          "v": 0.237,
          "w": 0.1128,
          "h": 0.2569,
          "order": 4,
          "shadow": {
            "art": "routine_park_path_bear_shadow",
            "u": 0.4666,
            "v": 0.2214,
            "w": 0.1128,
            "h": 0.0339
          },
          "doll": {
            "id": "bear",
            "u": 0.4607,
            "v": 0.2381,
            "k": 0.0001875,
            "wear": [
              "cap"
            ]
          }
        },
        {
          "id": "dad",
          "art": "routine_park_path_dad",
          "u": 0.5894,
          "v": 0.1892,
          "w": 0.1504,
          "h": 0.329,
          "order": 5,
          "shadow": {
            "art": "routine_park_path_dad_shadow",
            "u": 0.5969,
            "v": 0.1736,
            "w": 0.1499,
            "h": 0.0339
          },
          "doll": {
            "id": "dad",
            "u": 0.5896,
            "v": 0.1904,
            "k": 0.0002509
          }
        },
        {
          "id": "flowers",
          "art": "routine_park_path_flowers",
          "u": 0.3533,
          "v": 0.1198,
          "w": 0.2026,
          "h": 0.1797,
          "order": 6,
          "shadow": {
            "art": "routine_park_path_flowers_shadow",
            "u": 0.3638,
            "v": 0.1042,
            "w": 0.2031,
            "h": 0.0347
          },
          "doll": {
            "id": "flowers3",
            "u": 0.3529,
            "v": 0.1212,
            "k": 0.00031
          }
        },
        {
          "id": "mom",
          "art": "routine_park_path_mom",
          "u": 0.6655,
          "v": 0.0087,
          "w": 0.1553,
          "h": 0.3351,
          "order": 7,
          "shadow": {
            "art": "routine_park_path_mom_shadow",
            "u": 0.6733,
            "v": 0,
            "w": 0.1543,
            "h": 0.0278
          },
          "doll": {
            "id": "mom",
            "u": 0.6647,
            "v": 0.0097,
            "k": 0.0002556
          }
        }
      ]
    },
    "playground": {
      "bg": "routine_park_playground_bg",
      "tilt": 0.866,
      "pieces": [
        {
          "id": "tower",
          "art": "routine_park_playground_tower",
          "u": 0.6396,
          "v": 0.5252,
          "w": 0.1543,
          "h": 0.4384,
          "order": 0
        },
        {
          "id": "tube",
          "art": "routine_park_playground_tube",
          "u": 0.2126,
          "v": 0.2578,
          "w": 0.1021,
          "h": 0.145,
          "order": 1
        },
        {
          "id": "slide",
          "art": "routine_park_playground_slide",
          "u": 0.6409,
          "v": 0.2231,
          "w": 0.3081,
          "h": 0.3307,
          "order": 2,
          "shadow": {
            "art": "routine_park_playground_slide_shadow",
            "u": 0.657,
            "v": 0.2101,
            "w": 0.3091,
            "h": 0.0278
          }
        },
        {
          "id": "dad",
          "art": "routine_park_playground_dad",
          "u": 0.425,
          "v": 0.1745,
          "w": 0.1255,
          "h": 0.2743,
          "order": 3,
          "shadow": {
            "art": "routine_park_playground_dad_shadow",
            "u": 0.4314,
            "v": 0.1606,
            "w": 0.1255,
            "h": 0.0286
          },
          "doll": {
            "id": "dad",
            "u": 0.4252,
            "v": 0.1749,
            "k": 0.0002095
          }
        },
        {
          "id": "sandbox",
          "art": "routine_park_playground_sandbox",
          "u": 0.3269,
          "v": 0.1233,
          "w": 0.1401,
          "h": 0.1276,
          "order": 4,
          "shadow": {
            "art": "routine_park_playground_sandbox_shadow",
            "u": 0.334,
            "v": 0.1094,
            "w": 0.1396,
            "h": 0.0295
          },
          "alts": {
            "castle": {
              "art": "routine_park_playground_sandbox_castle",
              "u": 0.3269,
              "v": 0.1233,
              "w": 0.1567,
              "h": 0.2387
            },
            "flat": {
              "art": "routine_park_playground_sandbox_flat",
              "u": 0.3267,
              "v": 0.1233,
              "w": 0.165,
              "h": 0.0443
            }
          }
        },
        {
          "id": "bear",
          "art": "routine_park_playground_bear",
          "u": 0.5737,
          "v": 0.0443,
          "w": 0.0996,
          "h": 0.2266,
          "order": 5,
          "shadow": {
            "art": "routine_park_playground_bear_shadow",
            "u": 0.5791,
            "v": 0.0304,
            "w": 0.0996,
            "h": 0.0295
          },
          "doll": {
            "id": "bear",
            "u": 0.5737,
            "v": 0.0451,
            "k": 0.0001656,
            "wear": [
              "cap"
            ]
          }
        },
        {
          "id": "bucket",
          "art": "routine_park_playground_bucket",
          "u": 0.439,
          "v": 0.0208,
          "w": 0.0967,
          "h": 0.1476,
          "order": 6,
          "shadow": {
            "art": "routine_park_playground_bucket_shadow",
            "u": 0.4438,
            "v": 0.0069,
            "w": 0.0957,
            "h": 0.0304
          }
        },
        {
          "id": "mom",
          "art": "routine_park_playground_mom",
          "u": 0.6807,
          "v": 0.0104,
          "w": 0.1299,
          "h": 0.2804,
          "order": 7,
          "shadow": {
            "art": "routine_park_playground_mom_shadow",
            "u": 0.6868,
            "v": 0,
            "w": 0.1294,
            "h": 0.026
          },
          "doll": {
            "id": "mom",
            "u": 0.6798,
            "v": 0.0109,
            "k": 0.0002143
          }
        }
      ]
    }
  },
  "museum": {
    "lobby": {
      "bg": "routine_museum_lobby_bg",
      "tilt": 0.766,
      "pieces": [
        {
          "id": "poster",
          "art": "routine_museum_lobby_poster",
          "u": 0.3848,
          "v": 0.579,
          "w": 0.125,
          "h": 0.2083,
          "order": 0
        },
        {
          "id": "hook",
          "art": "routine_museum_lobby_hook",
          "u": 0.7712,
          "v": 0.3976,
          "w": 0.1382,
          "h": 0.2005,
          "order": 1,
          "shadow": {
            "art": "routine_museum_lobby_hook_shadow",
            "u": 0.7783,
            "v": 0.3785,
            "w": 0.1377,
            "h": 0.0399
          },
          "alts": {
            "on": {
              "art": "routine_museum_lobby_hook_on",
              "u": 0.7712,
              "v": 0.3976,
              "w": 0.1382,
              "h": 0.2005
            }
          }
        },
        {
          "id": "booth",
          "art": "routine_museum_lobby_booth",
          "u": 0.2676,
          "v": 0.3707,
          "w": 0.1748,
          "h": 0.3073,
          "order": 2,
          "shadow": {
            "art": "routine_museum_lobby_booth_shadow",
            "u": 0.2766,
            "v": 0.3524,
            "w": 0.1743,
            "h": 0.0399
          }
        },
        {
          "id": "mom",
          "art": "routine_museum_lobby_mom",
          "u": 0.6436,
          "v": 0.2257,
          "w": 0.1367,
          "h": 0.2613,
          "order": 3,
          "shadow": {
            "art": "routine_museum_lobby_mom_shadow",
            "u": 0.6504,
            "v": 0.2057,
            "w": 0.1357,
            "h": 0.0408
          },
          "doll": {
            "id": "mom",
            "u": 0.6429,
            "v": 0.2261,
            "k": 0.0002254
          }
        },
        {
          "id": "dad",
          "art": "routine_museum_lobby_dad",
          "u": 0.4121,
          "v": 0.2196,
          "w": 0.1396,
          "h": 0.27,
          "order": 4,
          "shadow": {
            "art": "routine_museum_lobby_dad_shadow",
            "u": 0.4192,
            "v": 0.1997,
            "w": 0.1392,
            "h": 0.0408
          },
          "doll": {
            "id": "dad",
            "u": 0.4123,
            "v": 0.2205,
            "k": 0.0002327
          }
        },
        {
          "id": "bear",
          "art": "routine_museum_lobby_bear",
          "u": 0.5232,
          "v": 0.1918,
          "w": 0.1069,
          "h": 0.2144,
          "order": 5,
          "shadow": {
            "art": "routine_museum_lobby_bear_shadow",
            "u": 0.5288,
            "v": 0.1719,
            "w": 0.1064,
            "h": 0.0408
          },
          "doll": {
            "id": "bear",
            "u": 0.5232,
            "v": 0.1923,
            "k": 0.0001773,
            "wear": [
              "cap"
            ]
          }
        },
        {
          "id": "toy",
          "art": "routine_museum_lobby_toy",
          "u": 0.2488,
          "v": 0.2326,
          "w": 0.1382,
          "h": 0.1458,
          "order": 6,
          "doll": {
            "id": "toydino",
            "u": 0.2563,
            "v": 0.2327,
            "k": 0.000179
          }
        },
        {
          "id": "prints",
          "art": "routine_museum_lobby_prints",
          "u": 0.5962,
          "v": 0.046,
          "w": 0.2402,
          "h": 0.138,
          "order": 7
        }
      ]
    },
    "hall": {
      "bg": "routine_museum_hall_bg",
      "tilt": 0.766,
      "pieces": [
        {
          "id": "ptero",
          "art": "routine_museum_hall_ptero",
          "u": 0.4119,
          "v": 0.7839,
          "w": 0.229,
          "h": 0.1832,
          "order": 0
        },
        {
          "id": "skeleton",
          "art": "routine_museum_hall_skeleton",
          "u": 0.5134,
          "v": 0.2908,
          "w": 0.5063,
          "h": 0.4635,
          "order": 1,
          "shadow": {
            "art": "routine_museum_hall_skeleton_shadow",
            "u": 0.5398,
            "v": 0.2743,
            "w": 0.5083,
            "h": 0.0356
          },
          "doll": {
            "id": "bones",
            "u": 0.5081,
            "v": 0.292,
            "k": 0.0003862
          }
        },
        {
          "id": "case",
          "art": "routine_museum_hall_case",
          "u": 0.7986,
          "v": 0.2422,
          "w": 0.0942,
          "h": 0.2014,
          "order": 2,
          "shadow": {
            "art": "routine_museum_hall_case_shadow",
            "u": 0.8037,
            "v": 0.2248,
            "w": 0.0938,
            "h": 0.0365
          },
          "alts": {
            "on": {
              "art": "routine_museum_hall_case_on",
              "u": 0.7986,
              "v": 0.2422,
              "w": 0.0942,
              "h": 0.2014
            }
          }
        },
        {
          "id": "dad",
          "art": "routine_museum_hall_dad",
          "u": 0.2168,
          "v": 0.2318,
          "w": 0.124,
          "h": 0.2405,
          "order": 3,
          "shadow": {
            "art": "routine_museum_hall_dad_shadow",
            "u": 0.2231,
            "v": 0.2144,
            "w": 0.124,
            "h": 0.0365
          },
          "doll": {
            "id": "dad",
            "u": 0.217,
            "v": 0.2328,
            "k": 0.0002068
          }
        },
        {
          "id": "rope",
          "art": "routine_museum_hall_rope",
          "u": 0.564,
          "v": 0.0868,
          "w": 0.1729,
          "h": 0.1319,
          "order": 4,
          "shadow": {
            "art": "routine_museum_hall_rope_shadow",
            "u": 0.5725,
            "v": 0.0694,
            "w": 0.1724,
            "h": 0.0373
          }
        },
        {
          "id": "mom",
          "art": "routine_museum_hall_mom",
          "u": 0.4153,
          "v": 0.0582,
          "w": 0.1265,
          "h": 0.2413,
          "order": 5,
          "shadow": {
            "art": "routine_museum_hall_mom_shadow",
            "u": 0.4214,
            "v": 0.0399,
            "w": 0.126,
            "h": 0.0373
          },
          "doll": {
            "id": "mom",
            "u": 0.4146,
            "v": 0.0585,
            "k": 0.0002087
          }
        },
        {
          "id": "bear",
          "art": "routine_museum_hall_bear",
          "u": 0.3108,
          "v": 0.0226,
          "w": 0.0991,
          "h": 0.1988,
          "order": 6,
          "shadow": {
            "art": "routine_museum_hall_bear_shadow",
            "u": 0.3159,
            "v": 0.0043,
            "w": 0.0986,
            "h": 0.0373
          },
          "alts": {
            "behind": {
              "art": "routine_museum_hall_bear_behind",
              "u": 0.3108,
              "v": 0.0226,
              "w": 0.0991,
              "h": 0.1988,
              "doll": {
                "id": "bear",
                "u": 0.3107,
                "v": 0.023,
                "k": 0.0001643,
                "wear": [
                  "cap"
                ],
                "pose": "behind"
              }
            }
          },
          "doll": {
            "id": "bear",
            "u": 0.3107,
            "v": 0.023,
            "k": 0.0001643,
            "wear": [
              "cap"
            ]
          }
        },
        {
          "id": "egg",
          "art": "routine_museum_hall_egg",
          "u": 0.6809,
          "v": 0.0217,
          "w": 0.1167,
          "h": 0.1606,
          "order": 7,
          "shadow": {
            "art": "routine_museum_hall_egg_shadow",
            "u": 0.6868,
            "v": 0.0043,
            "w": 0.1157,
            "h": 0.0373
          },
          "alts": {
            "crack": {
              "art": "routine_museum_hall_egg_crack",
              "u": 0.6809,
              "v": 0.0217,
              "w": 0.1167,
              "h": 0.1606
            },
            "baby": {
              "art": "routine_museum_hall_egg_baby",
              "u": 0.6809,
              "v": 0.0217,
              "w": 0.1167,
              "h": 0.1901,
              "doll": {
                "id": "eggbaby",
                "u": 0.6807,
                "v": 0.023,
                "k": 0.0001643
              }
            }
          }
        }
      ]
    },
    "lab": {
      "bg": "routine_museum_lab_bg",
      "tilt": 0.766,
      "pieces": [
        {
          "id": "hat",
          "art": "routine_museum_lab_hat",
          "u": 0.2178,
          "v": 0.4722,
          "w": 0.1104,
          "h": 0.2491,
          "order": 0,
          "shadow": {
            "art": "routine_museum_lab_hat_shadow",
            "u": 0.2234,
            "v": 0.4514,
            "w": 0.1099,
            "h": 0.0425
          },
          "alts": {
            "on": {
              "art": "routine_museum_lab_hat_on",
              "u": 0.2178,
              "v": 0.4714,
              "w": 0.0918,
              "h": 0.2101
            }
          }
        },
        {
          "id": "bones",
          "art": "routine_museum_lab_bones",
          "u": 0.4189,
          "v": 0.4661,
          "w": 0.207,
          "h": 0.2448,
          "order": 1,
          "shadow": {
            "art": "routine_museum_lab_bones_shadow",
            "u": 0.4292,
            "v": 0.4462,
            "w": 0.2061,
            "h": 0.0425
          },
          "alts": {
            "one": {
              "art": "routine_museum_lab_bones_one",
              "u": 0.4189,
              "v": 0.4661,
              "w": 0.207,
              "h": 0.2448
            },
            "two": {
              "art": "routine_museum_lab_bones_two",
              "u": 0.4189,
              "v": 0.4661,
              "w": 0.207,
              "h": 0.2448
            },
            "done": {
              "art": "routine_museum_lab_bones_done",
              "u": 0.4189,
              "v": 0.4661,
              "w": 0.207,
              "h": 0.2448
            }
          }
        },
        {
          "id": "tunnel",
          "art": "routine_museum_lab_tunnel",
          "u": 0.7324,
          "v": 0.4384,
          "w": 0.21,
          "h": 0.1736,
          "order": 2,
          "shadow": {
            "art": "routine_museum_lab_tunnel_shadow",
            "u": 0.7434,
            "v": 0.4184,
            "w": 0.2104,
            "h": 0.0425
          }
        },
        {
          "id": "dad",
          "art": "routine_museum_lab_dad",
          "u": 0.5847,
          "v": 0.2656,
          "w": 0.1509,
          "h": 0.2917,
          "order": 3,
          "shadow": {
            "art": "routine_museum_lab_dad_shadow",
            "u": 0.5923,
            "v": 0.2448,
            "w": 0.1504,
            "h": 0.0434
          },
          "doll": {
            "id": "dad",
            "u": 0.5848,
            "v": 0.2664,
            "k": 0.0002513
          }
        },
        {
          "id": "dig",
          "art": "routine_museum_lab_dig",
          "u": 0.2539,
          "v": 0.2231,
          "w": 0.1963,
          "h": 0.1806,
          "order": 4,
          "shadow": {
            "art": "routine_museum_lab_dig_shadow",
            "u": 0.2637,
            "v": 0.2023,
            "w": 0.1963,
            "h": 0.0443
          },
          "alts": {
            "bone": {
              "art": "routine_museum_lab_dig_bone",
              "u": 0.2539,
              "v": 0.2231,
              "w": 0.1963,
              "h": 0.1806
            },
            "fossil": {
              "art": "routine_museum_lab_dig_fossil",
              "u": 0.2539,
              "v": 0.224,
              "w": 0.1963,
              "h": 0.1988
            }
          }
        },
        {
          "id": "lens",
          "art": "routine_museum_lab_lens",
          "u": 0.7593,
          "v": 0.224,
          "w": 0.1572,
          "h": 0.1606,
          "order": 5,
          "shadow": {
            "art": "routine_museum_lab_lens_shadow",
            "u": 0.7673,
            "v": 0.2023,
            "w": 0.1567,
            "h": 0.0443
          },
          "alts": {
            "on": {
              "art": "routine_museum_lab_lens_on",
              "u": 0.7563,
              "v": 0.2231,
              "w": 0.1514,
              "h": 0.2491
            }
          }
        },
        {
          "id": "bear",
          "art": "routine_museum_lab_bear",
          "u": 0.4346,
          "v": 0.217,
          "w": 0.1162,
          "h": 0.2335,
          "order": 6,
          "shadow": {
            "art": "routine_museum_lab_bear_shadow",
            "u": 0.4407,
            "v": 0.1962,
            "w": 0.1157,
            "h": 0.0443
          },
          "alts": {
            "hat": {
              "art": "routine_museum_lab_bear_hat",
              "u": 0.4346,
              "v": 0.217,
              "w": 0.1162,
              "h": 0.2352,
              "doll": {
                "id": "bear",
                "u": 0.4346,
                "v": 0.2183,
                "k": 0.0001922,
                "wear": [
                  "helmet"
                ]
              }
            }
          },
          "doll": {
            "id": "bear",
            "u": 0.4346,
            "v": 0.2183,
            "k": 0.0001922,
            "wear": [
              "cap"
            ]
          }
        },
        {
          "id": "mom",
          "art": "routine_museum_lab_mom",
          "u": 0.636,
          "v": 0.0547,
          "w": 0.1538,
          "h": 0.2943,
          "order": 7,
          "shadow": {
            "art": "routine_museum_lab_mom_shadow",
            "u": 0.6433,
            "v": 0.0321,
            "w": 0.1528,
            "h": 0.046
          },
          "doll": {
            "id": "mom",
            "u": 0.6349,
            "v": 0.0554,
            "k": 0.0002536
          }
        }
      ]
    }
  },
  "bike": {
    "home": {
      "bg": "routine_bike_home_bg",
      "tilt": 0.866,
      "pieces": [
        {
          "id": "door",
          "art": "routine_bike_home_door",
          "u": 0.6284,
          "v": 0.5122,
          "w": 0.124,
          "h": 0.2708,
          "order": 0,
          "alts": {
            "on": {
              "art": "routine_bike_home_door_on",
              "u": 0.6284,
              "v": 0.5122,
              "w": 0.124,
              "h": 0.2708
            }
          }
        },
        {
          "id": "mailbox",
          "art": "routine_bike_home_mailbox",
          "u": 0.7952,
          "v": 0.4297,
          "w": 0.0903,
          "h": 0.2049,
          "order": 1,
          "shadow": {
            "art": "routine_bike_home_mailbox_shadow",
            "u": 0.7998,
            "v": 0.4141,
            "w": 0.0898,
            "h": 0.0339
          }
        },
        {
          "id": "mom",
          "art": "routine_bike_home_mom",
          "u": 0.4326,
          "v": 0.4149,
          "w": 0.1445,
          "h": 0.3125,
          "order": 2,
          "shadow": {
            "art": "routine_bike_home_mom_shadow",
            "u": 0.4397,
            "v": 0.3984,
            "w": 0.144,
            "h": 0.0339
          },
          "doll": {
            "id": "mom",
            "u": 0.4317,
            "v": 0.4154,
            "k": 0.0002385
          }
        },
        {
          "id": "dad",
          "art": "routine_bike_home_dad",
          "u": 0.2336,
          "v": 0.3116,
          "w": 0.1519,
          "h": 0.3325,
          "order": 3,
          "shadow": {
            "art": "routine_bike_home_dad_shadow",
            "u": 0.2412,
            "v": 0.2951,
            "w": 0.1514,
            "h": 0.0347
          },
          "doll": {
            "id": "dad",
            "u": 0.2338,
            "v": 0.3125,
            "k": 0.0002532
          }
        },
        {
          "id": "helmet",
          "art": "routine_bike_home_helmet",
          "u": 0.387,
          "v": 0.2535,
          "w": 0.1245,
          "h": 0.2101,
          "order": 4,
          "shadow": {
            "art": "routine_bike_home_helmet_shadow",
            "u": 0.3931,
            "v": 0.2378,
            "w": 0.124,
            "h": 0.0347
          },
          "alts": {
            "on": {
              "art": "routine_bike_home_helmet_on",
              "u": 0.387,
              "v": 0.2535,
              "w": 0.1245,
              "h": 0.2101
            }
          }
        },
        {
          "id": "bike",
          "art": "routine_bike_home_bike",
          "u": 0.6846,
          "v": 0.2387,
          "w": 0.1611,
          "h": 0.171,
          "order": 5,
          "shadow": {
            "art": "routine_bike_home_bike_shadow",
            "u": 0.6926,
            "v": 0.2231,
            "w": 0.1606,
            "h": 0.0347
          }
        },
        {
          "id": "bear",
          "art": "routine_bike_home_bear",
          "u": 0.5359,
          "v": 0.2248,
          "w": 0.1187,
          "h": 0.2587,
          "order": 6,
          "shadow": {
            "art": "routine_bike_home_bear_shadow",
            "u": 0.542,
            "v": 0.2083,
            "w": 0.1182,
            "h": 0.0347
          },
          "alts": {
            "helmet": {
              "art": "routine_bike_home_bear_helmet",
              "u": 0.5359,
              "v": 0.2248,
              "w": 0.1187,
              "h": 0.2752,
              "doll": {
                "id": "bear",
                "u": 0.536,
                "v": 0.2257,
                "k": 0.0001964,
                "wear": [
                  "shell"
                ]
              }
            }
          },
          "doll": {
            "id": "bear",
            "u": 0.536,
            "v": 0.2257,
            "k": 0.0001964
          }
        }
      ]
    },
    "walk": {
      "bg": "routine_bike_walk_bg",
      "tilt": 0.866,
      "pieces": [
        {
          "id": "tree",
          "art": "routine_bike_walk_tree",
          "u": 0.5947,
          "v": 0.533,
          "w": 0.2734,
          "h": 0.467,
          "order": 0,
          "shadow": {
            "art": "routine_bike_walk_tree_shadow",
            "u": 0.6086,
            "v": 0.5174,
            "w": 0.2739,
            "h": 0.0321
          }
        },
        {
          "id": "butterfly",
          "art": "routine_bike_walk_butterfly",
          "u": 0.374,
          "v": 0.572,
          "w": 0.1221,
          "h": 0.1415,
          "order": 1,
          "doll": {
            "id": "butterfly",
            "u": 0.3737,
            "v": 0.5693,
            "k": 0.0001855
          }
        },
        {
          "id": "flowers",
          "art": "routine_bike_walk_flowers",
          "u": 0.667,
          "v": 0.4036,
          "w": 0.1846,
          "h": 0.1615,
          "order": 2,
          "shadow": {
            "art": "routine_bike_walk_flowers_shadow",
            "u": 0.676,
            "v": 0.3872,
            "w": 0.1841,
            "h": 0.0339
          },
          "doll": {
            "id": "flowers3",
            "u": 0.6664,
            "v": 0.4043,
            "k": 0.0002804
          }
        },
        {
          "id": "dad",
          "art": "routine_bike_walk_dad",
          "u": 0.2366,
          "v": 0.283,
          "w": 0.1528,
          "h": 0.3351,
          "order": 3,
          "shadow": {
            "art": "routine_bike_walk_dad_shadow",
            "u": 0.2444,
            "v": 0.2665,
            "w": 0.1528,
            "h": 0.0347
          },
          "doll": {
            "id": "dad",
            "u": 0.2367,
            "v": 0.284,
            "k": 0.0002552
          }
        },
        {
          "id": "cat",
          "art": "routine_bike_walk_cat",
          "u": 0.7917,
          "v": 0.2726,
          "w": 0.0933,
          "h": 0.2257,
          "order": 4,
          "shadow": {
            "art": "routine_bike_walk_cat_shadow",
            "u": 0.7969,
            "v": 0.2569,
            "w": 0.0928,
            "h": 0.0347
          },
          "doll": {
            "id": "cat",
            "u": 0.7893,
            "v": 0.2744,
            "k": 0.0001667
          }
        },
        {
          "id": "mom",
          "art": "routine_bike_walk_mom",
          "u": 0.4983,
          "v": 0.2595,
          "w": 0.1509,
          "h": 0.3264,
          "order": 5,
          "shadow": {
            "art": "routine_bike_walk_mom_shadow",
            "u": 0.5059,
            "v": 0.2422,
            "w": 0.1504,
            "h": 0.0356
          },
          "doll": {
            "id": "mom",
            "u": 0.4975,
            "v": 0.2599,
            "k": 0.0002491
          }
        },
        {
          "id": "bear",
          "art": "routine_bike_walk_bear",
          "u": 0.3611,
          "v": 0.2248,
          "w": 0.1187,
          "h": 0.2752,
          "order": 6,
          "shadow": {
            "art": "routine_bike_walk_bear_shadow",
            "u": 0.3672,
            "v": 0.2083,
            "w": 0.1182,
            "h": 0.0347
          },
          "doll": {
            "id": "bearride",
            "u": 0.3611,
            "v": 0.2257,
            "k": 0.0001964,
            "wear": [
              "shell"
            ]
          }
        }
      ]
    },
    "cross": {
      "bg": "routine_bike_cross_bg",
      "tilt": 0.866,
      "pieces": [
        {
          "id": "birds",
          "art": "routine_bike_cross_birds",
          "u": 0.7129,
          "v": 0.5668,
          "w": 0.1963,
          "h": 0.1267,
          "order": 0,
          "shadow": {
            "art": "routine_bike_cross_birds_shadow",
            "u": 0.7229,
            "v": 0.5538,
            "w": 0.1958,
            "h": 0.0286
          },
          "doll": {
            "id": "birdpair",
            "u": 0.7127,
            "v": 0.568,
            "k": 0.0001624
          }
        },
        {
          "id": "light",
          "art": "routine_bike_cross_light",
          "u": 0.3889,
          "v": 0.5486,
          "w": 0.0864,
          "h": 0.3498,
          "order": 1,
          "shadow": {
            "art": "routine_bike_cross_light_shadow",
            "u": 0.3933,
            "v": 0.5347,
            "w": 0.0854,
            "h": 0.0295
          },
          "alts": {
            "on": {
              "art": "routine_bike_cross_light_on",
              "u": 0.3889,
              "v": 0.5486,
              "w": 0.0864,
              "h": 0.3498
            }
          }
        },
        {
          "id": "flowers",
          "art": "routine_bike_cross_flowers",
          "u": 0.5217,
          "v": 0.5477,
          "w": 0.1616,
          "h": 0.1545,
          "order": 2,
          "shadow": {
            "art": "routine_bike_cross_flowers_shadow",
            "u": 0.5295,
            "v": 0.5347,
            "w": 0.1606,
            "h": 0.0295
          },
          "doll": {
            "id": "flowers5",
            "u": 0.5214,
            "v": 0.5494,
            "k": 0.0002451
          }
        },
        {
          "id": "car",
          "art": "routine_bike_cross_car",
          "u": 0.2654,
          "v": 0.3151,
          "w": 0.2124,
          "h": 0.1745,
          "order": 3,
          "shadow": {
            "art": "routine_bike_cross_car_shadow",
            "u": 0.2761,
            "v": 0.3003,
            "w": 0.2124,
            "h": 0.0313
          }
        },
        {
          "id": "dad",
          "art": "routine_bike_cross_dad",
          "u": 0.6677,
          "v": 0.1753,
          "w": 0.145,
          "h": 0.3168,
          "order": 4,
          "shadow": {
            "art": "routine_bike_cross_dad_shadow",
            "u": 0.675,
            "v": 0.1597,
            "w": 0.145,
            "h": 0.033
          },
          "doll": {
            "id": "dad",
            "u": 0.668,
            "v": 0.1758,
            "k": 0.0002419
          }
        },
        {
          "id": "bear",
          "art": "routine_bike_cross_bear",
          "u": 0.5193,
          "v": 0.1563,
          "w": 0.1108,
          "h": 0.2587,
          "order": 5,
          "shadow": {
            "art": "routine_bike_cross_bear_shadow",
            "u": 0.5251,
            "v": 0.1406,
            "w": 0.1108,
            "h": 0.033
          },
          "doll": {
            "id": "bearride",
            "u": 0.5193,
            "v": 0.1569,
            "k": 0.0001843,
            "wear": [
              "shell"
            ]
          }
        },
        {
          "id": "mom",
          "art": "routine_bike_cross_mom",
          "u": 0.3838,
          "v": 0.1181,
          "w": 0.1445,
          "h": 0.3125,
          "order": 6,
          "shadow": {
            "art": "routine_bike_cross_mom_shadow",
            "u": 0.3909,
            "v": 0.1016,
            "w": 0.144,
            "h": 0.0339
          },
          "doll": {
            "id": "mom",
            "u": 0.3829,
            "v": 0.1184,
            "k": 0.0002385
          }
        }
      ]
    },
    "park": {
      "bg": "routine_bike_park_bg",
      "tilt": 0.866,
      "pieces": [
        {
          "id": "bench",
          "art": "routine_bike_park_bench",
          "u": 0.7385,
          "v": 0.5234,
          "w": 0.1938,
          "h": 0.1615,
          "order": 0,
          "shadow": {
            "art": "routine_bike_park_bench_shadow",
            "u": 0.7483,
            "v": 0.5069,
            "w": 0.1938,
            "h": 0.0347
          },
          "alts": {
            "on": {
              "art": "routine_bike_park_bench_on",
              "u": 0.7385,
              "v": 0.5234,
              "w": 0.1938,
              "h": 0.1615
            }
          }
        },
        {
          "id": "ball",
          "art": "routine_bike_park_ball",
          "u": 0.3254,
          "v": 0.3984,
          "w": 0.1001,
          "h": 0.1528,
          "order": 1,
          "shadow": {
            "art": "routine_bike_park_ball_shadow",
            "u": 0.3303,
            "v": 0.3819,
            "w": 0.0991,
            "h": 0.0356
          }
        },
        {
          "id": "dad",
          "art": "routine_bike_park_dad",
          "u": 0.5662,
          "v": 0.2726,
          "w": 0.1606,
          "h": 0.3516,
          "order": 2,
          "shadow": {
            "art": "routine_bike_park_dad_shadow",
            "u": 0.5742,
            "v": 0.2552,
            "w": 0.1602,
            "h": 0.0365
          },
          "doll": {
            "id": "dad",
            "u": 0.5664,
            "v": 0.2732,
            "k": 0.000268
          }
        },
        {
          "id": "mom",
          "art": "routine_bike_park_mom",
          "u": 0.7644,
          "v": 0.2266,
          "w": 0.1597,
          "h": 0.3446,
          "order": 3,
          "shadow": {
            "art": "routine_bike_park_mom_shadow",
            "u": 0.7722,
            "v": 0.2092,
            "w": 0.1587,
            "h": 0.0365
          },
          "doll": {
            "id": "mom",
            "u": 0.7636,
            "v": 0.2274,
            "k": 0.000263
          }
        },
        {
          "id": "bike",
          "art": "routine_bike_park_bike",
          "u": 0.2578,
          "v": 0.2214,
          "w": 0.1689,
          "h": 0.1797,
          "order": 4,
          "shadow": {
            "art": "routine_bike_park_bike_shadow",
            "u": 0.2664,
            "v": 0.204,
            "w": 0.1685,
            "h": 0.0365
          }
        },
        {
          "id": "bear",
          "art": "routine_bike_park_bear",
          "u": 0.4238,
          "v": 0.1797,
          "w": 0.125,
          "h": 0.2917,
          "order": 5,
          "shadow": {
            "art": "routine_bike_park_bear_shadow",
            "u": 0.4302,
            "v": 0.1615,
            "w": 0.125,
            "h": 0.0382
          },
          "alts": {
            "bare": {
              "art": "routine_bike_park_bear_bare",
              "u": 0.4238,
              "v": 0.1797,
              "w": 0.125,
              "h": 0.2734,
              "doll": {
                "id": "bear",
                "u": 0.4238,
                "v": 0.1806,
                "k": 0.0002079
              }
            }
          },
          "doll": {
            "id": "bear",
            "u": 0.4238,
            "v": 0.1806,
            "k": 0.0002079,
            "wear": [
              "shell"
            ]
          }
        },
        {
          "id": "bottle",
          "art": "routine_bike_park_bottle",
          "u": 0.6465,
          "v": 0.125,
          "w": 0.1133,
          "h": 0.2188,
          "order": 6,
          "shadow": {
            "art": "routine_bike_park_bottle_shadow",
            "u": 0.6521,
            "v": 0.1085,
            "w": 0.1118,
            "h": 0.0373
          }
        }
      ]
    }
  },
  "home": {
    "living": {
      "bg": "routine_home_living_bg",
      "tilt": 0.766,
      "pieces": [
        {
          "id": "window",
          "art": "routine_home_living_window",
          "u": 0.5757,
          "v": 0.6519,
          "w": 0.2617,
          "h": 0.2344,
          "order": 0,
          "alts": {
            "night": {
              "art": "routine_home_living_window_night",
              "u": 0.5757,
              "v": 0.6519,
              "w": 0.2617,
              "h": 0.2344
            }
          }
        },
        {
          "id": "clock",
          "art": "routine_home_living_clock",
          "u": 0.2334,
          "v": 0.8368,
          "w": 0.0996,
          "h": 0.1441,
          "order": 1,
          "alts": {
            "out": {
              "art": "routine_home_living_clock_out",
              "u": 0.2395,
              "v": 0.8368,
              "w": 0.1118,
              "h": 0.1441,
              "doll": {
                "id": "cuckoo",
                "u": 0.2333,
                "v": 0.8333,
                "k": 0.0001922,
                "pose": "out"
              }
            }
          },
          "doll": {
            "id": "cuckoo",
            "u": 0.2333,
            "v": 0.8333,
            "k": 0.0001922
          }
        },
        {
          "id": "frame",
          "art": "routine_home_living_frame",
          "u": 0.3792,
          "v": 0.8403,
          "w": 0.106,
          "h": 0.1372,
          "order": 2,
          "alts": {
            "star": {
              "art": "routine_home_living_frame_star",
              "u": 0.3792,
              "v": 0.8403,
              "w": 0.106,
              "h": 0.1372
            },
            "fish": {
              "art": "routine_home_living_frame_fish",
              "u": 0.3792,
              "v": 0.8403,
              "w": 0.106,
              "h": 0.1372
            }
          }
        },
        {
          "id": "door",
          "art": "routine_home_living_door",
          "u": 0.2332,
          "v": 0.4644,
          "w": 0.146,
          "h": 0.3498,
          "order": 3
        },
        {
          "id": "wardrobe",
          "art": "routine_home_living_wardrobe",
          "u": 0.3782,
          "v": 0.4245,
          "w": 0.1274,
          "h": 0.3663,
          "order": 4,
          "shadow": {
            "art": "routine_home_living_wardrobe_shadow",
            "u": 0.385,
            "v": 0.4019,
            "w": 0.1274,
            "h": 0.0451
          }
        },
        {
          "id": "bookshelf",
          "art": "routine_home_living_bookshelf",
          "u": 0.7742,
          "v": 0.4245,
          "w": 0.1372,
          "h": 0.322,
          "order": 5,
          "shadow": {
            "art": "routine_home_living_bookshelf_shadow",
            "u": 0.781,
            "v": 0.4019,
            "w": 0.1372,
            "h": 0.0451
          }
        },
        {
          "id": "toybox",
          "art": "routine_home_living_toybox",
          "u": 0.2324,
          "v": 0.2413,
          "w": 0.1582,
          "h": 0.1962,
          "order": 6,
          "shadow": {
            "art": "routine_home_living_toybox_shadow",
            "u": 0.2407,
            "v": 0.2188,
            "w": 0.1582,
            "h": 0.0469
          }
        },
        {
          "id": "plant",
          "art": "routine_home_living_plant",
          "u": 0.802,
          "v": 0.2413,
          "w": 0.0825,
          "h": 0.1797,
          "order": 7,
          "shadow": {
            "art": "routine_home_living_plant_shadow",
            "u": 0.8062,
            "v": 0.2188,
            "w": 0.082,
            "h": 0.0469
          },
          "alts": {
            "bloom": {
              "art": "routine_home_living_plant_bloom",
              "u": 0.802,
              "v": 0.2413,
              "w": 0.0825,
              "h": 0.2118
            }
          }
        },
        {
          "id": "easel",
          "art": "routine_home_living_easel",
          "u": 0.6814,
          "v": 0.1519,
          "w": 0.1206,
          "h": 0.2752,
          "order": 8,
          "shadow": {
            "art": "routine_home_living_easel_shadow",
            "u": 0.6875,
            "v": 0.1293,
            "w": 0.1201,
            "h": 0.0469
          }
        },
        {
          "id": "ball",
          "art": "routine_home_living_ball",
          "u": 0.551,
          "v": 0.1198,
          "w": 0.0981,
          "h": 0.1337,
          "order": 9,
          "shadow": {
            "art": "routine_home_living_ball_shadow",
            "u": 0.5559,
            "v": 0.0964,
            "w": 0.0981,
            "h": 0.0477
          }
        },
        {
          "id": "xylophone",
          "art": "routine_home_living_xylophone",
          "u": 0.3765,
          "v": 0.1128,
          "w": 0.1875,
          "h": 0.2049,
          "order": 10,
          "shadow": {
            "art": "routine_home_living_xylophone_shadow",
            "u": 0.3862,
            "v": 0.0894,
            "w": 0.1875,
            "h": 0.0477
          }
        }
      ],
      "bear": [
        0.396,
        0.258,
        0.655,
        0.718
      ]
    },
    "playroom": {
      "bg": "routine_home_playroom_bg",
      "tilt": 0.766,
      "pieces": [
        {
          "id": "cards",
          "art": "routine_home_playroom_cards",
          "u": 0.636,
          "v": 0.6927,
          "w": 0.1665,
          "h": 0.158,
          "order": 0
        },
        {
          "id": "bathdoor",
          "art": "routine_home_playroom_bathdoor",
          "u": 0.2332,
          "v": 0.4644,
          "w": 0.1509,
          "h": 0.3498,
          "order": 1
        },
        {
          "id": "abacus",
          "art": "routine_home_playroom_abacus",
          "u": 0.3782,
          "v": 0.4245,
          "w": 0.1528,
          "h": 0.2283,
          "order": 2,
          "shadow": {
            "art": "routine_home_playroom_abacus_shadow",
            "u": 0.3862,
            "v": 0.4019,
            "w": 0.1533,
            "h": 0.0451
          }
        },
        {
          "id": "table",
          "art": "routine_home_playroom_table",
          "u": 0.759,
          "v": 0.4184,
          "w": 0.1646,
          "h": 0.2743,
          "order": 3,
          "shadow": {
            "art": "routine_home_playroom_table_shadow",
            "u": 0.7673,
            "v": 0.3967,
            "w": 0.1646,
            "h": 0.0443
          }
        },
        {
          "id": "lens",
          "art": "routine_home_playroom_lens",
          "u": 0.2234,
          "v": 0.2422,
          "w": 0.1235,
          "h": 0.2214,
          "order": 4,
          "shadow": {
            "art": "routine_home_playroom_lens_shadow",
            "u": 0.2295,
            "v": 0.2188,
            "w": 0.124,
            "h": 0.0469
          }
        },
        {
          "id": "picnic",
          "art": "routine_home_playroom_picnic",
          "u": 0.7805,
          "v": 0.1979,
          "w": 0.1382,
          "h": 0.2231,
          "order": 5,
          "shadow": {
            "art": "routine_home_playroom_picnic_shadow",
            "u": 0.7874,
            "v": 0.1745,
            "w": 0.1382,
            "h": 0.0469
          }
        },
        {
          "id": "jigsaw",
          "art": "routine_home_playroom_jigsaw",
          "u": 0.3481,
          "v": 0.1128,
          "w": 0.1826,
          "h": 0.1892,
          "order": 6,
          "shadow": {
            "art": "routine_home_playroom_jigsaw_shadow",
            "u": 0.3577,
            "v": 0.0894,
            "w": 0.1831,
            "h": 0.0477
          }
        },
        {
          "id": "baskets",
          "art": "routine_home_playroom_baskets",
          "u": 0.6719,
          "v": 0.1128,
          "w": 0.208,
          "h": 0.1632,
          "order": 7,
          "shadow": {
            "art": "routine_home_playroom_baskets_shadow",
            "u": 0.6826,
            "v": 0.0894,
            "w": 0.209,
            "h": 0.0477
          }
        },
        {
          "id": "blocks",
          "art": "routine_home_playroom_blocks",
          "u": 0.5137,
          "v": 0.0929,
          "w": 0.1162,
          "h": 0.1606,
          "order": 8,
          "shadow": {
            "art": "routine_home_playroom_blocks_shadow",
            "u": 0.5195,
            "v": 0.0694,
            "w": 0.1162,
            "h": 0.0477
          }
        }
      ],
      "bear": [
        0.396,
        0.258,
        0.655,
        0.718
      ]
    },
    "library": {
      "bg": "routine_home_library_bg",
      "tilt": 0.766,
      "pieces": [],
      "slots": [
        {
          "u": 0.4438,
          "v": 0.6927,
          "w": 0.5525,
          "h": 0.2311
        },
        {
          "u": 0.4438,
          "v": 0.4309,
          "w": 0.5525,
          "h": 0.2311
        },
        {
          "u": 0.4438,
          "v": 0.1692,
          "w": 0.5525,
          "h": 0.2311
        }
      ],
      "bear": [
        0.7,
        0.075,
        0.86,
        0.36
      ]
    },
    "shops": {
      "bg": "routine_home_shops_bg",
      "tilt": 0.866,
      "pieces": [
        {
          "id": "clinic",
          "art": "routine_home_shops_clinic",
          "u": 0.2437,
          "v": 0.4236,
          "w": 0.1494,
          "h": 0.3524,
          "order": 0,
          "shadow": {
            "art": "routine_home_shops_clinic_shadow",
            "u": 0.2512,
            "v": 0.4097,
            "w": 0.1499,
            "h": 0.0286
          }
        },
        {
          "id": "dentist",
          "art": "routine_home_shops_dentist",
          "u": 0.4146,
          "v": 0.4236,
          "w": 0.1494,
          "h": 0.3524,
          "order": 1,
          "shadow": {
            "art": "routine_home_shops_dentist_shadow",
            "u": 0.4221,
            "v": 0.4097,
            "w": 0.1499,
            "h": 0.0286
          }
        },
        {
          "id": "barber",
          "art": "routine_home_shops_barber",
          "u": 0.5854,
          "v": 0.4236,
          "w": 0.1494,
          "h": 0.3524,
          "order": 2,
          "shadow": {
            "art": "routine_home_shops_barber_shadow",
            "u": 0.593,
            "v": 0.4097,
            "w": 0.1499,
            "h": 0.0286
          }
        },
        {
          "id": "fruit",
          "art": "routine_home_shops_fruit",
          "u": 0.7563,
          "v": 0.4236,
          "w": 0.1494,
          "h": 0.3524,
          "order": 3,
          "shadow": {
            "art": "routine_home_shops_fruit_shadow",
            "u": 0.7639,
            "v": 0.4097,
            "w": 0.1499,
            "h": 0.0286
          }
        },
        {
          "id": "cloud",
          "art": "routine_home_shops_cloud",
          "u": 0.2688,
          "v": 0.8099,
          "w": 0.1206,
          "h": 0.1033,
          "order": 4
        },
        {
          "id": "pinwheel",
          "art": "routine_home_shops_pinwheel",
          "u": 0.2358,
          "v": 0.2639,
          "w": 0.1045,
          "h": 0.1615,
          "order": 5
        },
        {
          "id": "balloons",
          "art": "routine_home_shops_balloons",
          "u": 0.6924,
          "v": 0.2109,
          "w": 0.1035,
          "h": 0.283,
          "order": 6,
          "shadow": {
            "art": "routine_home_shops_balloons_shadow",
            "u": 0.6978,
            "v": 0.1962,
            "w": 0.1035,
            "h": 0.0313
          },
          "doll": {
            "id": "balloons",
            "u": 0.6919,
            "v": 0.2117,
            "k": 0.0002181
          }
        }
      ],
      "bear": [
        0.4297,
        0.223,
        0.5703,
        0.473
      ]
    },
    "museum": {
      "bg": "routine_home_museum_bg",
      "tilt": 0.866,
      "pieces": [
        {
          "id": "museum",
          "art": "routine_home_museum_museum",
          "u": 0.5,
          "v": 0.4236,
          "w": 0.3438,
          "h": 0.5339,
          "order": 0,
          "shadow": {
            "art": "routine_home_museum_museum_shadow",
            "u": 0.5178,
            "v": 0.4097,
            "w": 0.3452,
            "h": 0.0286
          }
        },
        {
          "id": "butterfly",
          "art": "routine_home_museum_butterfly",
          "u": 0.2212,
          "v": 0.526,
          "w": 0.1084,
          "h": 0.125,
          "order": 1,
          "doll": {
            "id": "butterfly",
            "u": 0.2213,
            "v": 0.5221,
            "k": 0.0001663
          }
        },
        {
          "id": "cloud",
          "art": "routine_home_museum_cloud",
          "u": 0.2205,
          "v": 0.8099,
          "w": 0.1206,
          "h": 0.1033,
          "order": 2
        },
        {
          "id": "dino",
          "art": "routine_home_museum_dino",
          "u": 0.7415,
          "v": 0.3021,
          "w": 0.1304,
          "h": 0.1563,
          "order": 3,
          "shadow": {
            "art": "routine_home_museum_dino_shadow",
            "u": 0.748,
            "v": 0.2873,
            "w": 0.1299,
            "h": 0.0304
          },
          "doll": {
            "id": "toydino",
            "u": 0.7487,
            "v": 0.3026,
            "k": 0.0001696
          }
        },
        {
          "id": "egg",
          "art": "routine_home_museum_egg",
          "u": 0.2942,
          "v": 0.2769,
          "w": 0.1206,
          "h": 0.1875,
          "order": 4,
          "shadow": {
            "art": "routine_home_museum_egg_shadow",
            "u": 0.3003,
            "v": 0.2622,
            "w": 0.1211,
            "h": 0.0304
          },
          "alts": {
            "crack": {
              "art": "routine_home_museum_egg_crack",
              "u": 0.2942,
              "v": 0.2769,
              "w": 0.1206,
              "h": 0.1875
            },
            "baby": {
              "art": "routine_home_museum_egg_baby",
              "u": 0.2942,
              "v": 0.276,
              "w": 0.1206,
              "h": 0.2222,
              "doll": {
                "id": "eggbaby",
                "u": 0.2941,
                "v": 0.2772,
                "k": 0.000171
              }
            }
          }
        }
      ],
      "bear": [
        0.4297,
        0.223,
        0.5703,
        0.473
      ]
    },
    "school": {
      "bg": "routine_home_school_bg",
      "tilt": 0.866,
      "pieces": [
        {
          "id": "kinder",
          "art": "routine_home_school_kinder",
          "u": 0.5,
          "v": 0.4236,
          "w": 0.4854,
          "h": 0.4948,
          "order": 0,
          "shadow": {
            "art": "routine_home_school_kinder_shadow",
            "u": 0.5254,
            "v": 0.4097,
            "w": 0.4873,
            "h": 0.0286
          }
        },
        {
          "id": "balloons",
          "art": "routine_home_school_balloons",
          "u": 0.21,
          "v": 0.5738,
          "w": 0.1035,
          "h": 0.184,
          "order": 1,
          "doll": {
            "id": "balloonsky",
            "u": 0.2093,
            "v": 0.577,
            "k": 0.0001905
          }
        },
        {
          "id": "butterfly",
          "art": "routine_home_school_butterfly",
          "u": 0.7866,
          "v": 0.5668,
          "w": 0.1084,
          "h": 0.125,
          "order": 2,
          "doll": {
            "id": "butterfly",
            "u": 0.7867,
            "v": 0.5632,
            "k": 0.0001659
          }
        },
        {
          "id": "cloud",
          "art": "routine_home_school_cloud",
          "u": 0.1985,
          "v": 0.8099,
          "w": 0.1206,
          "h": 0.0964,
          "order": 3
        },
        {
          "id": "pal1",
          "art": "routine_home_school_pal1_rabbit",
          "u": 0.2227,
          "v": 0.2769,
          "w": 0.0908,
          "h": 0.276,
          "order": 4,
          "shadow": {
            "art": "routine_home_school_pal1_shadow",
            "u": 0.2271,
            "v": 0.2622,
            "w": 0.0908,
            "h": 0.0304
          },
          "cast": {
            "rabbit": {
              "art": "routine_home_school_pal1_rabbit",
              "u": 0.2227,
              "v": 0.2769,
              "w": 0.0908,
              "h": 0.276,
              "doll": {
                "id": "rabbit",
                "u": 0.2224,
                "v": 0.2772,
                "k": 0.000171
              }
            },
            "pig": {
              "art": "routine_home_school_pal1_pig",
              "u": 0.2224,
              "v": 0.2769,
              "w": 0.0894,
              "h": 0.2127,
              "doll": {
                "id": "pig",
                "u": 0.2224,
                "v": 0.2772,
                "k": 0.0001607
              }
            },
            "koala": {
              "art": "routine_home_school_pal1_koala",
              "u": 0.2227,
              "v": 0.2769,
              "w": 0.1221,
              "h": 0.217,
              "doll": {
                "id": "koala",
                "u": 0.2224,
                "v": 0.2772,
                "k": 0.0001607
              }
            },
            "penguin": {
              "art": "routine_home_school_pal1_penguin",
              "u": 0.2224,
              "v": 0.2769,
              "w": 0.0815,
              "h": 0.1979,
              "doll": {
                "id": "penguin",
                "u": 0.2224,
                "v": 0.2772,
                "k": 0.0001539
              }
            }
          },
          "doll": {
            "id": "rabbit",
            "u": 0.2224,
            "v": 0.2772,
            "k": 0.000171
          }
        },
        {
          "id": "teacher",
          "art": "routine_home_school_teacher",
          "u": 0.7646,
          "v": 0.2682,
          "w": 0.1553,
          "h": 0.2813,
          "order": 5,
          "shadow": {
            "art": "routine_home_school_teacher_shadow",
            "u": 0.7727,
            "v": 0.2535,
            "w": 0.1558,
            "h": 0.0304
          },
          "doll": {
            "id": "elephant",
            "u": 0.7648,
            "v": 0.2686,
            "k": 0.0002057
          }
        },
        {
          "id": "pal2",
          "art": "routine_home_school_pal2_cat",
          "u": 0.6443,
          "v": 0.2066,
          "w": 0.0835,
          "h": 0.2023,
          "order": 6,
          "shadow": {
            "art": "routine_home_school_pal2_shadow",
            "u": 0.6484,
            "v": 0.1918,
            "w": 0.084,
            "h": 0.0313
          },
          "cast": {
            "cat": {
              "art": "routine_home_school_pal2_cat",
              "u": 0.6443,
              "v": 0.2066,
              "w": 0.0835,
              "h": 0.2023,
              "doll": {
                "id": "cat",
                "u": 0.6418,
                "v": 0.2073,
                "k": 0.0001502
              }
            },
            "frog": {
              "art": "routine_home_school_pal2_frog",
              "u": 0.6418,
              "v": 0.2066,
              "w": 0.0835,
              "h": 0.2144,
              "doll": {
                "id": "frog",
                "u": 0.6418,
                "v": 0.2073,
                "k": 0.0001572
              }
            },
            "deer": {
              "art": "routine_home_school_pal2_deer",
              "u": 0.6418,
              "v": 0.2066,
              "w": 0.1206,
              "h": 0.2326,
              "doll": {
                "id": "deer",
                "u": 0.6418,
                "v": 0.2073,
                "k": 0.0001642
              }
            },
            "lion": {
              "art": "routine_home_school_pal2_lion",
              "u": 0.6414,
              "v": 0.2066,
              "w": 0.1177,
              "h": 0.2396,
              "doll": {
                "id": "lion",
                "u": 0.6418,
                "v": 0.2073,
                "k": 0.0001712
              }
            }
          },
          "doll": {
            "id": "cat",
            "u": 0.6418,
            "v": 0.2073,
            "k": 0.0001502
          }
        },
        {
          "id": "pal3",
          "art": "routine_home_school_pal3_dog",
          "u": 0.3579,
          "v": 0.1979,
          "w": 0.1084,
          "h": 0.2118,
          "order": 7,
          "shadow": {
            "art": "routine_home_school_pal3_shadow",
            "u": 0.3633,
            "v": 0.1823,
            "w": 0.1084,
            "h": 0.0321
          },
          "cast": {
            "dog": {
              "art": "routine_home_school_pal3_dog",
              "u": 0.3579,
              "v": 0.1979,
              "w": 0.1084,
              "h": 0.2118,
              "doll": {
                "id": "dog",
                "u": 0.3578,
                "v": 0.1983,
                "k": 0.0001647
              }
            },
            "monkey": {
              "art": "routine_home_school_pal3_monkey",
              "u": 0.3577,
              "v": 0.1979,
              "w": 0.1138,
              "h": 0.2118,
              "doll": {
                "id": "monkey",
                "u": 0.3578,
                "v": 0.1983,
                "k": 0.0001647
              }
            },
            "hippo": {
              "art": "routine_home_school_pal3_hippo",
              "u": 0.3579,
              "v": 0.1979,
              "w": 0.0898,
              "h": 0.2283,
              "doll": {
                "id": "hippo",
                "u": 0.3578,
                "v": 0.1983,
                "k": 0.0001717
              }
            },
            "raccoon": {
              "art": "routine_home_school_pal3_raccoon",
              "u": 0.3652,
              "v": 0.1979,
              "w": 0.1006,
              "h": 0.2135,
              "doll": {
                "id": "raccoon",
                "u": 0.3578,
                "v": 0.1983,
                "k": 0.0001611
              }
            },
            "fox": {
              "art": "routine_home_school_pal3_fox",
              "u": 0.3655,
              "v": 0.1979,
              "w": 0.1099,
              "h": 0.2318,
              "doll": {
                "id": "fox",
                "u": 0.3578,
                "v": 0.1983,
                "k": 0.0001647
              }
            },
            "cow": {
              "art": "routine_home_school_pal3_cow",
              "u": 0.3579,
              "v": 0.1979,
              "w": 0.127,
              "h": 0.2387,
              "doll": {
                "id": "cow",
                "u": 0.3578,
                "v": 0.1983,
                "k": 0.0001717
              }
            },
            "squirrel": {
              "art": "routine_home_school_pal3_squirrel",
              "u": 0.3708,
              "v": 0.1979,
              "w": 0.1099,
              "h": 0.2144,
              "doll": {
                "id": "squirrel",
                "u": 0.3578,
                "v": 0.1983,
                "k": 0.0001576
              }
            }
          },
          "doll": {
            "id": "dog",
            "u": 0.3578,
            "v": 0.1983,
            "k": 0.0001647
          }
        }
      ],
      "bear": [
        0.4297,
        0.223,
        0.5703,
        0.473
      ]
    },
    "site": {
      "bg": "routine_home_site_bg",
      "tilt": 0.866,
      "pieces": [
        {
          "id": "digger",
          "art": "routine_home_site_digger",
          "u": 0.2983,
          "v": 0.4549,
          "w": 0.2441,
          "h": 0.2925,
          "order": 0,
          "shadow": {
            "art": "routine_home_site_digger_shadow",
            "u": 0.3108,
            "v": 0.4427,
            "w": 0.2446,
            "h": 0.0243
          }
        },
        {
          "id": "crane",
          "art": "routine_home_site_crane",
          "u": 0.7109,
          "v": 0.454,
          "w": 0.2051,
          "h": 0.2569,
          "order": 1,
          "shadow": {
            "art": "routine_home_site_crane_shadow",
            "u": 0.7214,
            "v": 0.4427,
            "w": 0.2056,
            "h": 0.0243
          }
        },
        {
          "id": "cloud",
          "art": "routine_home_site_cloud",
          "u": 0.5198,
          "v": 0.829,
          "w": 0.103,
          "h": 0.0833,
          "order": 2
        },
        {
          "id": "cones",
          "art": "routine_home_site_cones",
          "u": 0.3687,
          "v": 0.2934,
          "w": 0.0723,
          "h": 0.1476,
          "order": 3,
          "shadow": {
            "art": "routine_home_site_cones_shadow",
            "u": 0.3723,
            "v": 0.2813,
            "w": 0.0728,
            "h": 0.026
          }
        },
        {
          "id": "pipes",
          "art": "routine_home_site_pipes",
          "u": 0.2288,
          "v": 0.2405,
          "w": 0.145,
          "h": 0.2031,
          "order": 4,
          "shadow": {
            "art": "routine_home_site_pipes_shadow",
            "u": 0.2363,
            "v": 0.2283,
            "w": 0.1455,
            "h": 0.0269
          }
        },
        {
          "id": "dozer",
          "art": "routine_home_site_dozer",
          "u": 0.738,
          "v": 0.2257,
          "w": 0.1948,
          "h": 0.2023,
          "order": 5,
          "shadow": {
            "art": "routine_home_site_dozer_shadow",
            "u": 0.748,
            "v": 0.2127,
            "w": 0.1953,
            "h": 0.0269
          }
        },
        {
          "id": "dirt",
          "art": "routine_home_site_dirt",
          "u": 0.3777,
          "v": 0.1285,
          "w": 0.2349,
          "h": 0.1424,
          "order": 6,
          "shadow": {
            "art": "routine_home_site_dirt_shadow",
            "u": 0.3896,
            "v": 0.1155,
            "w": 0.2354,
            "h": 0.0278
          }
        }
      ],
      "bear": [
        0.4297,
        0.223,
        0.5703,
        0.473
      ]
    },
    "front": {
      "bg": "routine_home_front_bg",
      "tilt": 0.866,
      "pieces": [
        {
          "id": "house",
          "art": "routine_home_front_house",
          "u": 0.4231,
          "v": 0.4236,
          "w": 0.438,
          "h": 0.5373,
          "order": 0,
          "shadow": {
            "art": "routine_home_front_house_shadow",
            "u": 0.4458,
            "v": 0.4097,
            "w": 0.4395,
            "h": 0.0286
          }
        },
        {
          "id": "housedoor",
          "art": "routine_home_front_housedoor",
          "u": 0.5166,
          "v": 0.4201,
          "w": 0.1055,
          "h": 0.2309,
          "order": 1,
          "alts": {
            "on": {
              "art": "routine_home_front_housedoor_on",
              "u": 0.5166,
              "v": 0.4201,
              "w": 0.1055,
              "h": 0.2309
            }
          }
        },
        {
          "id": "flowers",
          "art": "routine_home_front_flowers",
          "u": 0.6816,
          "v": 0.3802,
          "w": 0.1514,
          "h": 0.1328,
          "order": 2,
          "shadow": {
            "art": "routine_home_front_flowers_shadow",
            "u": 0.6897,
            "v": 0.3655,
            "w": 0.1519,
            "h": 0.0304
          },
          "doll": {
            "id": "flowers3",
            "u": 0.682,
            "v": 0.3806,
            "k": 0.0002317
          }
        },
        {
          "id": "mailbox",
          "art": "routine_home_front_mailbox",
          "u": 0.8071,
          "v": 0.3759,
          "w": 0.0801,
          "h": 0.1823,
          "order": 3,
          "shadow": {
            "art": "routine_home_front_mailbox_shadow",
            "u": 0.811,
            "v": 0.362,
            "w": 0.0801,
            "h": 0.0295
          },
          "alts": {
            "on": {
              "art": "routine_home_front_mailbox_on",
              "u": 0.8071,
              "v": 0.3759,
              "w": 0.0801,
              "h": 0.1997
            }
          }
        },
        {
          "id": "butterfly",
          "art": "routine_home_front_butterfly",
          "u": 0.7175,
          "v": 0.5564,
          "w": 0.1089,
          "h": 0.1259,
          "order": 4,
          "doll": {
            "id": "butterfly",
            "u": 0.7175,
            "v": 0.5527,
            "k": 0.0001661
          }
        },
        {
          "id": "cloud",
          "art": "routine_home_front_cloud",
          "u": 0.7026,
          "v": 0.8099,
          "w": 0.1201,
          "h": 0.1033,
          "order": 5
        },
        {
          "id": "cat",
          "art": "routine_home_front_cat",
          "u": 0.2573,
          "v": 0.2335,
          "w": 0.083,
          "h": 0.2005,
          "order": 6,
          "shadow": {
            "art": "routine_home_front_cat_shadow",
            "u": 0.2617,
            "v": 0.2179,
            "w": 0.083,
            "h": 0.0313
          },
          "doll": {
            "id": "cat",
            "u": 0.255,
            "v": 0.2338,
            "k": 0.000149
          }
        },
        {
          "id": "bike",
          "art": "routine_home_front_bike",
          "u": 0.6738,
          "v": 0.2066,
          "w": 0.1279,
          "h": 0.1363,
          "order": 7,
          "shadow": {
            "art": "routine_home_front_bike_shadow",
            "u": 0.6807,
            "v": 0.1918,
            "w": 0.1279,
            "h": 0.0313
          }
        }
      ],
      "bear": [
        0.4297,
        0.223,
        0.5703,
        0.473
      ]
    },
    "park": {
      "bg": "routine_home_park_bg",
      "tilt": 0.866,
      "pieces": [
        {
          "id": "kite",
          "art": "routine_home_park_kite",
          "u": 0.218,
          "v": 0.5573,
          "w": 0.106,
          "h": 0.283,
          "order": 0,
          "doll": {
            "id": "kite",
            "u": 0.2181,
            "v": 0.5581,
            "k": 0.0002109
          }
        },
        {
          "id": "park",
          "art": "routine_home_park_park",
          "u": 0.4993,
          "v": 0.4236,
          "w": 0.48,
          "h": 0.4531,
          "order": 1,
          "shadow": {
            "art": "routine_home_park_park_shadow",
            "u": 0.5242,
            "v": 0.4097,
            "w": 0.4819,
            "h": 0.0286
          }
        },
        {
          "id": "cloud",
          "art": "routine_home_park_cloud",
          "u": 0.3608,
          "v": 0.8307,
          "w": 0.1201,
          "h": 0.0955,
          "order": 2
        },
        {
          "id": "birds",
          "art": "routine_home_park_birds",
          "u": 0.2761,
          "v": 0.2769,
          "w": 0.2056,
          "h": 0.1319,
          "order": 3,
          "shadow": {
            "art": "routine_home_park_birds_shadow",
            "u": 0.2869,
            "v": 0.2622,
            "w": 0.2065,
            "h": 0.0304
          },
          "doll": {
            "id": "birdpair",
            "u": 0.2762,
            "v": 0.2772,
            "k": 0.000171
          }
        },
        {
          "id": "dog",
          "art": "routine_home_park_dog",
          "u": 0.7461,
          "v": 0.2595,
          "w": 0.1484,
          "h": 0.1753,
          "order": 4,
          "shadow": {
            "art": "routine_home_park_dog_shadow",
            "u": 0.7537,
            "v": 0.2448,
            "w": 0.1489,
            "h": 0.0304
          },
          "doll": {
            "id": "dogpet",
            "u": 0.743,
            "v": 0.26,
            "k": 0.0001719
          }
        },
        {
          "id": "ball",
          "art": "routine_home_park_ball",
          "u": 0.6104,
          "v": 0.1797,
          "w": 0.0801,
          "h": 0.1233,
          "order": 5,
          "shadow": {
            "art": "routine_home_park_ball_shadow",
            "u": 0.6145,
            "v": 0.1641,
            "w": 0.0806,
            "h": 0.0321
          }
        }
      ],
      "bear": [
        0.4297,
        0.223,
        0.5703,
        0.473
      ]
    },
    "nook": {
      "bg": "routine_home_nook_bg",
      "tilt": 0.766,
      "pieces": [],
      "slots": [
        {
          "u": 0.3916,
          "v": 0.1484,
          "w": 0.501,
          "h": 0.0382
        }
      ],
      "bear": [
        0.66,
        0.08,
        0.85,
        0.418
      ]
    },
    "bedroom": {
      "bg": "routine_home_bedroom_bg",
      "tilt": 0.766,
      "pieces": [
        {
          "id": "beads",
          "art": "routine_home_bedroom_beads",
          "u": 0.616,
          "v": 0.7405,
          "w": 0.2671,
          "h": 0.1372,
          "order": 0
        },
        {
          "id": "mirror",
          "art": "routine_home_bedroom_mirror",
          "u": 0.2466,
          "v": 0.4245,
          "w": 0.1172,
          "h": 0.3281,
          "order": 1,
          "shadow": {
            "art": "routine_home_bedroom_mirror_shadow",
            "u": 0.2524,
            "v": 0.4019,
            "w": 0.1172,
            "h": 0.0451
          }
        },
        {
          "id": "storybook",
          "art": "routine_home_bedroom_storybook",
          "u": 0.2527,
          "v": 0.2222,
          "w": 0.1431,
          "h": 0.2118,
          "order": 2,
          "shadow": {
            "art": "routine_home_bedroom_storybook_shadow",
            "u": 0.26,
            "v": 0.1997,
            "w": 0.1431,
            "h": 0.0469
          }
        },
        {
          "id": "bunny",
          "art": "routine_home_bedroom_bunny",
          "u": 0.7791,
          "v": 0.2231,
          "w": 0.0757,
          "h": 0.2005,
          "order": 3,
          "shadow": {
            "art": "routine_home_bedroom_bunny_shadow",
            "u": 0.783,
            "v": 0.1997,
            "w": 0.0757,
            "h": 0.0469
          },
          "doll": {
            "id": "plush",
            "u": 0.779,
            "v": 0.2232,
            "k": 0.0002011
          }
        },
        {
          "id": "nightlight",
          "art": "routine_home_bedroom_nightlight",
          "u": 0.655,
          "v": 0.1389,
          "w": 0.0747,
          "h": 0.1337,
          "order": 4,
          "shadow": {
            "art": "routine_home_bedroom_nightlight_shadow",
            "u": 0.6589,
            "v": 0.1163,
            "w": 0.0747,
            "h": 0.0469
          },
          "alts": {
            "on": {
              "art": "routine_home_bedroom_nightlight_on",
              "u": 0.6548,
              "v": 0.1389,
              "w": 0.1016,
              "h": 0.171
            }
          }
        },
        {
          "id": "memory",
          "art": "routine_home_bedroom_memory",
          "u": 0.4192,
          "v": 0.1059,
          "w": 0.1772,
          "h": 0.1745,
          "order": 5,
          "shadow": {
            "art": "routine_home_bedroom_memory_shadow",
            "u": 0.4287,
            "v": 0.0833,
            "w": 0.1777,
            "h": 0.0469
          }
        }
      ],
      "bear": [
        0.396,
        0.258,
        0.655,
        0.718
      ]
    }
  },
  "site": {
    "digger": {
      "bg": "routine_site_digger_bg",
      "tilt": 0.866,
      "pieces": [],
      "slots": [
        {
          "u": 0.5,
          "v": 0.2283,
          "w": 0.8857,
          "h": 0.013
        }
      ],
      "bear": [
        0.155,
        0.015,
        0.2956,
        0.265
      ]
    },
    "dozer": {
      "bg": "routine_site_dozer_bg",
      "tilt": 0.866,
      "pieces": [],
      "slots": [
        {
          "u": 0.5,
          "v": 0.2283,
          "w": 0.8857,
          "h": 0.013
        }
      ],
      "bear": [
        0.155,
        0.015,
        0.2956,
        0.265
      ]
    },
    "crane": {
      "bg": "routine_site_crane_bg",
      "tilt": 0.866,
      "pieces": [],
      "slots": [
        {
          "u": 0.5,
          "v": 0.2283,
          "w": 0.8857,
          "h": 0.013
        }
      ],
      "bear": [
        0.155,
        0.015,
        0.2956,
        0.265
      ]
    }
  },
  "shop": {
    "fruit": {
      "bg": "routine_shop_fruit_bg",
      "tilt": 0.766,
      "pieces": [],
      "slots": [
        {
          "u": 0.6355,
          "v": 0.5074,
          "w": 0.1213,
          "h": 0.1546
        },
        {
          "u": 0.7708,
          "v": 0.5074,
          "w": 0.1213,
          "h": 0.1546
        },
        {
          "u": 0.6355,
          "v": 0.3362,
          "w": 0.1213,
          "h": 0.1546
        },
        {
          "u": 0.7708,
          "v": 0.3362,
          "w": 0.1213,
          "h": 0.1546
        },
        {
          "u": 0.6355,
          "v": 0.1649,
          "w": 0.1213,
          "h": 0.1546
        },
        {
          "u": 0.7708,
          "v": 0.1649,
          "w": 0.1213,
          "h": 0.1546
        },
        {
          "u": 0.4956,
          "v": 0.0278,
          "w": 0.1494,
          "h": 0.0556
        }
      ],
      "bear": [
        0.135,
        0.06,
        0.535,
        0.771
      ]
    }
  },
  "wolf": {
    "meadow": {
      "bg": "routine_wolf_meadow_bg",
      "tilt": 0.866,
      "pieces": [
        {
          "id": "wolf",
          "art": "routine_wolf_meadow_wolf",
          "u": 0.7539,
          "v": 0.3377,
          "w": 0.1709,
          "h": 0.3681,
          "order": 0,
          "shadow": {
            "art": "routine_wolf_meadow_wolf_shadow",
            "u": 0.7629,
            "v": 0.3168,
            "w": 0.1714,
            "h": 0.0443
          },
          "alts": {
            "talk": {
              "art": "routine_wolf_meadow_wolf_talk",
              "u": 0.7539,
              "v": 0.3377,
              "w": 0.1709,
              "h": 0.3681
            },
            "wave": {
              "art": "routine_wolf_meadow_wolf_wave",
              "u": 0.7561,
              "v": 0.3377,
              "w": 0.1665,
              "h": 0.3741
            },
            "yum": {
              "art": "routine_wolf_meadow_wolf_yum",
              "u": 0.7539,
              "v": 0.3377,
              "w": 0.1709,
              "h": 0.3681
            },
            "chew": {
              "art": "routine_wolf_meadow_wolf_chew",
              "u": 0.7539,
              "v": 0.3377,
              "w": 0.1709,
              "h": 0.3681
            }
          },
          "doll": {
            "id": "wolf",
            "u": 0.7395,
            "v": 0.3389,
            "k": 0.0002571
          }
        }
      ],
      "slots": [
        {
          "u": 0.4377,
          "v": 0.513,
          "w": 0.1284,
          "h": 0.1493
        }
      ],
      "bear": [
        0.0943,
        0.2993,
        0.3357,
        0.7283
      ]
    }
  }
};
