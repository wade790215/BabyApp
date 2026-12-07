// 互動情境每一樣東西在畫面上的位置：工具產生的（python tools/paper-scenes.py），不要手改。
// u、v＝那一片底邊的中點在 16:9 畫面裡的位置（0～1，v 從下往上）；w、h＝佔畫面寬、高的比例；order 越大越前面。
export const RoutineRig = {
  "kindergarten": {
    "gate": {
      "bg": "routine_kindergarten_gate_bg",
      "tilt": 0.766,
      "pieces": [
        {
          "id": "teacher",
          "art": "routine_kindergarten_gate_teacher",
          "u": 0.6484,
          "v": 0.4878,
          "w": 0.1582,
          "h": 0.2778,
          "order": 0,
          "shadow": {
            "art": "routine_kindergarten_gate_teacher_shadow",
            "u": 0.7129,
            "v": 0.4679,
            "w": 0.2725,
            "h": 0.1094
          }
        },
        {
          "id": "rabbit",
          "art": "routine_kindergarten_gate_rabbit",
          "u": 0.2415,
          "v": 0.4714,
          "w": 0.0835,
          "h": 0.2326,
          "order": 1,
          "shadow": {
            "art": "routine_kindergarten_gate_rabbit_shadow",
            "u": 0.282,
            "v": 0.4514,
            "w": 0.1694,
            "h": 0.0955
          }
        },
        {
          "id": "dad",
          "art": "routine_kindergarten_gate_dad",
          "u": 0.3779,
          "v": 0.3655,
          "w": 0.1191,
          "h": 0.2856,
          "order": 2,
          "shadow": {
            "art": "routine_kindergarten_gate_dad_shadow",
            "u": 0.4509,
            "v": 0.3438,
            "w": 0.2544,
            "h": 0.1146
          }
        },
        {
          "id": "bear",
          "art": "routine_kindergarten_gate_bear",
          "u": 0.4961,
          "v": 0.342,
          "w": 0.0986,
          "h": 0.2352,
          "order": 3,
          "shadow": {
            "art": "routine_kindergarten_gate_bear_shadow",
            "u": 0.5525,
            "v": 0.3212,
            "w": 0.2017,
            "h": 0.0981
          },
          "alts": {
            "sad": {
              "art": "routine_kindergarten_gate_bear_sad",
              "u": 0.4961,
              "v": 0.342,
              "w": 0.0986,
              "h": 0.2352
            }
          }
        },
        {
          "id": "cat",
          "art": "routine_kindergarten_gate_cat",
          "u": 0.7568,
          "v": 0.3238,
          "w": 0.0869,
          "h": 0.1866,
          "order": 4,
          "shadow": {
            "art": "routine_kindergarten_gate_cat_shadow",
            "u": 0.801,
            "v": 0.3038,
            "w": 0.1665,
            "h": 0.0799
          }
        },
        {
          "id": "mailbox",
          "art": "routine_kindergarten_gate_mailbox",
          "u": 0.2168,
          "v": 0.3012,
          "w": 0.0918,
          "h": 0.184,
          "order": 5,
          "shadow": {
            "art": "routine_kindergarten_gate_mailbox_shadow",
            "u": 0.2651,
            "v": 0.2795,
            "w": 0.1797,
            "h": 0.0825
          }
        },
        {
          "id": "flowers",
          "art": "routine_kindergarten_gate_flowers",
          "u": 0.6016,
          "v": 0.1927,
          "w": 0.2021,
          "h": 0.158,
          "order": 6,
          "shadow": {
            "art": "routine_kindergarten_gate_flowers_shadow",
            "u": 0.635,
            "v": 0.171,
            "w": 0.2671,
            "h": 0.0738
          }
        }
      ]
    },
    "pickup": {
      "bg": "routine_kindergarten_pickup_bg",
      "tilt": 0.766,
      "pieces": [
        {
          "id": "teacher",
          "art": "routine_kindergarten_pickup_teacher",
          "u": 0.3379,
          "v": 0.4818,
          "w": 0.1582,
          "h": 0.2786,
          "order": 0,
          "shadow": {
            "art": "routine_kindergarten_pickup_teacher_shadow",
            "u": 0.4026,
            "v": 0.4627,
            "w": 0.2729,
            "h": 0.1094
          }
        },
        {
          "id": "cat",
          "art": "routine_kindergarten_pickup_cat",
          "u": 0.7612,
          "v": 0.4323,
          "w": 0.085,
          "h": 0.1823,
          "order": 1,
          "shadow": {
            "art": "routine_kindergarten_pickup_cat_shadow",
            "u": 0.8042,
            "v": 0.4123,
            "w": 0.1631,
            "h": 0.0781
          }
        },
        {
          "id": "bear",
          "art": "routine_kindergarten_pickup_bear",
          "u": 0.4717,
          "v": 0.3707,
          "w": 0.0986,
          "h": 0.2335,
          "order": 2,
          "shadow": {
            "art": "routine_kindergarten_pickup_bear_shadow",
            "u": 0.5276,
            "v": 0.3498,
            "w": 0.2007,
            "h": 0.0981
          }
        },
        {
          "id": "rabbit",
          "art": "routine_kindergarten_pickup_rabbit",
          "u": 0.2351,
          "v": 0.3472,
          "w": 0.0854,
          "h": 0.2387,
          "order": 3,
          "shadow": {
            "art": "routine_kindergarten_pickup_rabbit_shadow",
            "u": 0.2766,
            "v": 0.3264,
            "w": 0.1733,
            "h": 0.0981
          }
        },
        {
          "id": "dad",
          "art": "routine_kindergarten_pickup_dad",
          "u": 0.623,
          "v": 0.342,
          "w": 0.1201,
          "h": 0.2873,
          "order": 4,
          "shadow": {
            "art": "routine_kindergarten_pickup_dad_shadow",
            "u": 0.6965,
            "v": 0.3212,
            "w": 0.2554,
            "h": 0.1146
          }
        },
        {
          "id": "bus",
          "art": "routine_kindergarten_pickup_bus",
          "u": 0.4036,
          "v": 0.1736,
          "w": 0.2271,
          "h": 0.1563,
          "order": 5,
          "shadow": {
            "art": "routine_kindergarten_pickup_bus_shadow",
            "u": 0.4429,
            "v": 0.1528,
            "w": 0.29,
            "h": 0.0729
          }
        }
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
            "u": 0.3052,
            "v": 0.5703,
            "w": 0.249,
            "h": 0.0417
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
            "u": 0.467,
            "v": 0.559,
            "w": 0.2212,
            "h": 0.0425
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
          "id": "teacher",
          "art": "routine_kindergarten_class_teacher",
          "u": 0.7537,
          "v": 0.3872,
          "w": 0.1616,
          "h": 0.2839,
          "order": 4,
          "shadow": {
            "art": "routine_kindergarten_class_teacher_shadow",
            "u": 0.8191,
            "v": 0.3672,
            "w": 0.2778,
            "h": 0.0434
          }
        },
        {
          "id": "bear",
          "art": "routine_kindergarten_class_bear",
          "u": 0.4363,
          "v": 0.3533,
          "w": 0.0903,
          "h": 0.2344,
          "order": 5,
          "shadow": {
            "art": "routine_kindergarten_class_bear_shadow",
            "u": 0.4922,
            "v": 0.3325,
            "w": 0.1934,
            "h": 0.0434
          }
        },
        {
          "id": "blocks",
          "art": "routine_kindergarten_class_blocks",
          "u": 0.2673,
          "v": 0.2951,
          "w": 0.1909,
          "h": 0.1363,
          "order": 6,
          "shadow": {
            "art": "routine_kindergarten_class_blocks_shadow",
            "u": 0.2786,
            "v": 0.2743,
            "w": 0.2192,
            "h": 0.0443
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
          "order": 7,
          "shadow": {
            "art": "routine_kindergarten_class_xylo_shadow",
            "u": 0.615,
            "v": 0.2144,
            "w": 0.2573,
            "h": 0.0443
          }
        }
      ]
    },
    "pe": {
      "bg": "routine_kindergarten_pe_bg",
      "tilt": 0.766,
      "pieces": [
        {
          "id": "teacher",
          "art": "routine_kindergarten_pe_teacher",
          "u": 0.251,
          "v": 0.5573,
          "w": 0.1563,
          "h": 0.2743,
          "order": 0,
          "shadow": {
            "art": "routine_kindergarten_pe_teacher_shadow",
            "u": 0.3147,
            "v": 0.5382,
            "w": 0.269,
            "h": 0.1076
          }
        },
        {
          "id": "beam",
          "art": "routine_kindergarten_pe_beam",
          "u": 0.5618,
          "v": 0.553,
          "w": 0.2788,
          "h": 0.145,
          "order": 1,
          "shadow": {
            "art": "routine_kindergarten_pe_beam_shadow",
            "u": 0.5981,
            "v": 0.533,
            "w": 0.3281,
            "h": 0.0677
          }
        },
        {
          "id": "cones",
          "art": "routine_kindergarten_pe_cones",
          "u": 0.6748,
          "v": 0.4106,
          "w": 0.1592,
          "h": 0.1398,
          "order": 2,
          "shadow": {
            "art": "routine_kindergarten_pe_cones_shadow",
            "u": 0.6934,
            "v": 0.3898,
            "w": 0.2061,
            "h": 0.0668
          }
        },
        {
          "id": "hoop",
          "art": "routine_kindergarten_pe_hoop",
          "u": 0.3394,
          "v": 0.3828,
          "w": 0.2295,
          "h": 0.1259,
          "order": 3
        },
        {
          "id": "ball",
          "art": "routine_kindergarten_pe_ball",
          "u": 0.2205,
          "v": 0.25,
          "w": 0.1206,
          "h": 0.1649,
          "order": 4,
          "shadow": {
            "art": "routine_kindergarten_pe_ball_shadow",
            "u": 0.2524,
            "v": 0.2292,
            "w": 0.1738,
            "h": 0.0755
          }
        },
        {
          "id": "cat",
          "art": "routine_kindergarten_pe_cat",
          "u": 0.731,
          "v": 0.2413,
          "w": 0.0879,
          "h": 0.1884,
          "order": 5,
          "shadow": {
            "art": "routine_kindergarten_pe_cat_shadow",
            "u": 0.7759,
            "v": 0.2205,
            "w": 0.1689,
            "h": 0.0807
          }
        },
        {
          "id": "bear",
          "art": "routine_kindergarten_pe_bear",
          "u": 0.5,
          "v": 0.2049,
          "w": 0.0928,
          "h": 0.2413,
          "order": 6,
          "shadow": {
            "art": "routine_kindergarten_pe_bear_shadow",
            "u": 0.5579,
            "v": 0.1832,
            "w": 0.1987,
            "h": 0.1016
          }
        }
      ]
    },
    "pets": {
      "bg": "routine_kindergarten_pets_bg",
      "tilt": 0.766,
      "pieces": [
        {
          "id": "bunny",
          "art": "routine_kindergarten_pets_bunny",
          "u": 0.3208,
          "v": 0.4175,
          "w": 0.1396,
          "h": 0.1918,
          "order": 0,
          "shadow": {
            "art": "routine_kindergarten_pets_bunny_shadow",
            "u": 0.3643,
            "v": 0.3958,
            "w": 0.2158,
            "h": 0.0833
          }
        },
        {
          "id": "sheep",
          "art": "routine_kindergarten_pets_sheep",
          "u": 0.5095,
          "v": 0.4175,
          "w": 0.1763,
          "h": 0.1719,
          "order": 1,
          "shadow": {
            "art": "routine_kindergarten_pets_sheep_shadow",
            "u": 0.5483,
            "v": 0.3958,
            "w": 0.2373,
            "h": 0.079
          }
        },
        {
          "id": "chicken",
          "art": "routine_kindergarten_pets_chicken",
          "u": 0.7231,
          "v": 0.4175,
          "w": 0.1416,
          "h": 0.1832,
          "order": 2,
          "shadow": {
            "art": "routine_kindergarten_pets_chicken_shadow",
            "u": 0.7583,
            "v": 0.3958,
            "w": 0.1982,
            "h": 0.0816
          }
        },
        {
          "id": "bear",
          "art": "routine_kindergarten_pets_bear",
          "u": 0.2056,
          "v": 0.2283,
          "w": 0.0967,
          "h": 0.2517,
          "order": 3,
          "shadow": {
            "art": "routine_kindergarten_pets_bear_shadow",
            "u": 0.2656,
            "v": 0.2057,
            "w": 0.207,
            "h": 0.1059
          }
        },
        {
          "id": "carrot",
          "art": "routine_kindergarten_pets_carrot",
          "u": 0.3579,
          "v": 0.2196,
          "w": 0.0781,
          "h": 0.2101,
          "order": 4,
          "shadow": {
            "art": "routine_kindergarten_pets_carrot_shadow",
            "u": 0.4075,
            "v": 0.1962,
            "w": 0.1694,
            "h": 0.0911
          }
        },
        {
          "id": "corn",
          "art": "routine_kindergarten_pets_corn",
          "u": 0.6426,
          "v": 0.2179,
          "w": 0.1025,
          "h": 0.1849,
          "order": 5,
          "shadow": {
            "art": "routine_kindergarten_pets_corn_shadow",
            "u": 0.6746,
            "v": 0.1962,
            "w": 0.1567,
            "h": 0.0833
          }
        },
        {
          "id": "grass",
          "art": "routine_kindergarten_pets_grass",
          "u": 0.5005,
          "v": 0.1997,
          "w": 0.1084,
          "h": 0.1997,
          "order": 6,
          "shadow": {
            "art": "routine_kindergarten_pets_grass_shadow",
            "u": 0.5447,
            "v": 0.1771,
            "w": 0.189,
            "h": 0.0868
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
            "u": 0.2463,
            "v": 0.4948,
            "w": 0.1597,
            "h": 0.0425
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
            "u": 0.7434,
            "v": 0.4792,
            "w": 0.2046,
            "h": 0.0417
          }
        },
        {
          "id": "bear",
          "art": "routine_kindergarten_nap_bear",
          "u": 0.3582,
          "v": 0.3299,
          "w": 0.2153,
          "h": 0.1415,
          "order": 3,
          "shadow": {
            "art": "routine_kindergarten_nap_bear_shadow",
            "u": 0.3721,
            "v": 0.309,
            "w": 0.2422,
            "h": 0.0443
          }
        },
        {
          "id": "rabbit",
          "art": "routine_kindergarten_nap_rabbit",
          "u": 0.6379,
          "v": 0.3299,
          "w": 0.2173,
          "h": 0.1753,
          "order": 4,
          "shadow": {
            "art": "routine_kindergarten_nap_rabbit_shadow",
            "u": 0.6526,
            "v": 0.309,
            "w": 0.2466,
            "h": 0.0443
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
            "u": 0.5303,
            "v": 0.1276,
            "w": 0.1494,
            "h": 0.046
          }
        }
      ]
    },
    "play": {
      "bg": "routine_kindergarten_play_bg",
      "tilt": 0.766,
      "pieces": [
        {
          "id": "slide",
          "art": "routine_kindergarten_play_slide",
          "u": 0.2991,
          "v": 0.4991,
          "w": 0.2651,
          "h": 0.3411,
          "order": 0,
          "shadow": {
            "art": "routine_kindergarten_play_slide_shadow",
            "u": 0.3184,
            "v": 0.48,
            "w": 0.291,
            "h": 0.1285
          }
        },
        {
          "id": "swing",
          "art": "routine_kindergarten_play_swing",
          "u": 0.6094,
          "v": 0.4991,
          "w": 0.2725,
          "h": 0.2795,
          "order": 1,
          "shadow": {
            "art": "routine_kindergarten_play_swing_shadow",
            "u": 0.665,
            "v": 0.48,
            "w": 0.4053,
            "h": 0.1111
          }
        },
        {
          "id": "sandbox",
          "art": "routine_kindergarten_play_sandbox",
          "u": 0.5005,
          "v": 0.2986,
          "w": 0.1572,
          "h": 0.1267,
          "order": 2,
          "shadow": {
            "art": "routine_kindergarten_play_sandbox_shadow",
            "u": 0.512,
            "v": 0.2786,
            "w": 0.1899,
            "h": 0.0625
          },
          "alts": {
            "castle": {
              "art": "routine_kindergarten_play_sandbox_castle",
              "u": 0.5,
              "v": 0.2986,
              "w": 0.1758,
              "h": 0.237
            },
            "flat": {
              "art": "routine_kindergarten_play_sandbox_flat",
              "u": 0.5002,
              "v": 0.2986,
              "w": 0.1851,
              "h": 0.0443
            }
          }
        },
        {
          "id": "bear",
          "art": "routine_kindergarten_play_bear",
          "u": 0.2183,
          "v": 0.2587,
          "w": 0.0879,
          "h": 0.2292,
          "order": 3,
          "shadow": {
            "art": "routine_kindergarten_play_bear_shadow",
            "u": 0.2727,
            "v": 0.2387,
            "w": 0.188,
            "h": 0.0955
          }
        },
        {
          "id": "rabbit",
          "art": "routine_kindergarten_play_rabbit",
          "u": 0.7915,
          "v": 0.2587,
          "w": 0.083,
          "h": 0.2318,
          "order": 4,
          "shadow": {
            "art": "routine_kindergarten_play_rabbit_shadow",
            "u": 0.8315,
            "v": 0.2387,
            "w": 0.1689,
            "h": 0.0946
          }
        },
        {
          "id": "bucket",
          "art": "routine_kindergarten_play_bucket",
          "u": 0.3899,
          "v": 0.2387,
          "w": 0.106,
          "h": 0.1424,
          "order": 5,
          "shadow": {
            "art": "routine_kindergarten_play_bucket_shadow",
            "u": 0.4221,
            "v": 0.2188,
            "w": 0.1606,
            "h": 0.0677
          }
        },
        {
          "id": "shovel",
          "art": "routine_kindergarten_play_shovel",
          "u": 0.6106,
          "v": 0.2387,
          "w": 0.1011,
          "h": 0.151,
          "order": 6,
          "shadow": {
            "art": "routine_kindergarten_play_shovel_shadow",
            "u": 0.6304,
            "v": 0.2188,
            "w": 0.1523,
            "h": 0.0703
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
          "w": 0.1924,
          "h": 0.3377,
          "order": 3,
          "shadow": {
            "art": "routine_kindergarten_snack_teacher_shadow",
            "u": 0.7192,
            "v": 0.5269,
            "w": 0.333,
            "h": 0.0521
          }
        },
        {
          "id": "bear",
          "art": "routine_kindergarten_snack_bear",
          "u": 0.228,
          "v": 0.2552,
          "w": 0.1348,
          "h": 0.3333,
          "order": 4,
          "shadow": {
            "art": "routine_kindergarten_snack_bear_shadow",
            "u": 0.2979,
            "v": 0.2283,
            "w": 0.2842,
            "h": 0.0547
          }
        },
        {
          "id": "rabbit",
          "art": "routine_kindergarten_snack_rabbit",
          "u": 0.7571,
          "v": 0.2543,
          "w": 0.1343,
          "h": 0.3377,
          "order": 5,
          "shadow": {
            "art": "routine_kindergarten_snack_rabbit_shadow",
            "u": 0.8179,
            "v": 0.2283,
            "w": 0.2656,
            "h": 0.0547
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
            "u": 0.3757,
            "v": 0.0677,
            "w": 0.5278,
            "h": 0.0781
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
  }
};
