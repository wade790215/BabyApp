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
            "u": 0.7151,
            "v": 0.4679,
            "w": 0.2808,
            "h": 0.112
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
            "u": 0.2822,
            "v": 0.4514,
            "w": 0.1807,
            "h": 0.0972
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
            "u": 0.4539,
            "v": 0.3438,
            "w": 0.2622,
            "h": 0.1172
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
            "u": 0.5547,
            "v": 0.3203,
            "w": 0.208,
            "h": 0.1007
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
            "u": 0.803,
            "v": 0.303,
            "w": 0.1724,
            "h": 0.0825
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
            "u": 0.2668,
            "v": 0.2795,
            "w": 0.1851,
            "h": 0.0842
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
            "u": 0.6348,
            "v": 0.171,
            "w": 0.2744,
            "h": 0.0755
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
            "u": 0.2678,
            "v": 0.4618,
            "w": 0.3188,
            "h": 0.1215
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
            "u": 0.7219,
            "v": 0.4123,
            "w": 0.1733,
            "h": 0.0859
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
            "u": 0.4133,
            "v": 0.3498,
            "w": 0.2271,
            "h": 0.1076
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
            "u": 0.1724,
            "v": 0.3264,
            "w": 0.2217,
            "h": 0.1076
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
            "u": 0.5405,
            "v": 0.3203,
            "w": 0.2998,
            "h": 0.1276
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
            "u": 0.3674,
            "v": 0.1528,
            "w": 0.3286,
            "h": 0.0799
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
            "u": 0.3049,
            "v": 0.5694,
            "w": 0.2583,
            "h": 0.0425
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
            "u": 0.4673,
            "v": 0.559,
            "w": 0.2314,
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
            "u": 0.8215,
            "v": 0.3672,
            "w": 0.2856,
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
            "u": 0.4941,
            "v": 0.3325,
            "w": 0.1992,
            "h": 0.0443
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
            "u": 0.2791,
            "v": 0.2734,
            "w": 0.2251,
            "h": 0.0451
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
            "v": 0.2135,
            "w": 0.2632,
            "h": 0.0451
          }
        }
      ]
    }
  }
};
