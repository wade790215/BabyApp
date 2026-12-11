// 由 tools/bear-rig.py 產生，不要手改；要改小熊的樣子改 tools/paper-scenes/bear.js 再重跑那支工具。
// 座標都是小熊那個 1024 正方形裡的像素、y 往下。parts 是每一片的框 [x, y, 寬, 高]；
// eyes：眼睛是實心圓點（沒有眼白），box 是眼睛那一格的框、room 是圓點看旁邊最多移幾個像素；
// mouthTop 是嘴接著鼻子的那一點（嘴張開時從這裡往下拉）；blink 是眨眼閉上那一格用的弧線；
// 第 2 版（手、腳、耳朵各自一片）：head／ears／body（站、坐）／legs／arms 是哪一片；furry 是帶毛、要跟著毛色換的片；
// arms 每隻手三張（back 身體後面不描邊、mid 身體前面頭後面、front 頭前面整圈深色的邊），繞 joints 的 shoulderL／R 轉；
// joints 還有耳根 earL／R、垂著時的掌心 pawL／R；
// poses 是每個表情怎麼擺：arm 每隻手轉幾度（逆時針為正）、layer 那隻手在哪一層、rot、shift 是頭繞著 neck
// 逆時針歪幾度、再移多少、drop 是整隻往下移多少、sit 坐著（換坐著的身體、不畫腿），
// look 是圓點比待機時偏多少、pupil 是圓點的大小比例，lids 是閉著的眼睛那兩道弧線；
// spots 是小熊身上常用的點（u、v：0～1，原點左下；layer 是 head 跟著頭歪、body 不跟）；
// maxTilt 是待機的頭歪幾度以內脖子不露洞（工具量的）。
export const RIG = {
    "version": 2,
    "size": 1024,
    "scale": 0.9,
    "neck": [
        512,
        583.1
    ],
    "joints": {
        "shoulderL": [
            400.4,
            611.9
        ],
        "shoulderR": [
            623.6,
            611.9
        ],
        "earL": [
            358.1,
            284.3
        ],
        "earR": [
            665.9,
            284.3
        ],
        "pawL": [
            320.3,
            727.1
        ],
        "pawR": [
            703.7,
            727.1
        ]
    },
    "parts": {
        "rig_arm_l": [
            276,
            564,
            172,
            207
        ],
        "rig_arm_plain_l": [
            276,
            564,
            172,
            207
        ],
        "rig_arm_plain_r": [
            576,
            564,
            172,
            207
        ],
        "rig_arm_r": [
            576,
            564,
            172,
            207
        ],
        "rig_arm_rim_l": [
            271,
            559,
            182,
            217
        ],
        "rig_arm_rim_r": [
            571,
            559,
            182,
            217
        ],
        "rig_body": [
            365,
            563,
            294,
            302
        ],
        "rig_body_sit": [
            350,
            563,
            324,
            357
        ],
        "rig_ear_l": [
            240,
            158,
            164,
            163
        ],
        "rig_ear_r": [
            620,
            158,
            164,
            163
        ],
        "rig_head": [
            271,
            170,
            482,
            444
        ],
        "rig_leg_l": [
            373,
            815,
            118,
            113
        ],
        "rig_leg_r": [
            533,
            815,
            118,
            113
        ],
        "rig_lid_happy_l": [
            375,
            407,
            58,
            32
        ],
        "rig_lid_happy_r": [
            591,
            407,
            58,
            32
        ],
        "rig_lid_sleep_l": [
            376,
            412,
            56,
            26
        ],
        "rig_lid_sleep_r": [
            592,
            412,
            56,
            26
        ],
        "rig_mouth_happy": [
            468,
            464,
            88,
            69
        ],
        "rig_mouth_idle": [
            469,
            464,
            86,
            47
        ],
        "rig_mouth_sleep": [
            493,
            464,
            38,
            39
        ],
        "rig_mouth_surprised": [
            496,
            464,
            32,
            57
        ],
        "rig_mouth_think": [
            490,
            464,
            46,
            40
        ],
        "rig_pupil_l": [
            382,
            397,
            44,
            52
        ],
        "rig_pupil_r": [
            598,
            397,
            44,
            52
        ]
    },
    "furry": [
        "rig_arm_l",
        "rig_arm_plain_l",
        "rig_arm_plain_r",
        "rig_arm_r",
        "rig_arm_rim_l",
        "rig_arm_rim_r",
        "rig_body",
        "rig_body_sit",
        "rig_ear_l",
        "rig_ear_r",
        "rig_head",
        "rig_leg_l",
        "rig_leg_r"
    ],
    "head": "rig_head",
    "ears": {
        "l": "rig_ear_l",
        "r": "rig_ear_r"
    },
    "body": {
        "stand": "rig_body",
        "sit": "rig_body_sit"
    },
    "legs": {
        "l": "rig_leg_l",
        "r": "rig_leg_r"
    },
    "arms": {
        "l": {
            "back": "rig_arm_plain_l",
            "mid": "rig_arm_l",
            "front": "rig_arm_rim_l"
        },
        "r": {
            "back": "rig_arm_plain_r",
            "mid": "rig_arm_r",
            "front": "rig_arm_rim_r"
        }
    },
    "eyes": {
        "l": {
            "white": null,
            "box": [
                370,
                385,
                68,
                76
            ],
            "pupil": "rig_pupil_l",
            "center": [
                404,
                422.9
            ],
            "pupilCenter": [
                404,
                422.9
            ],
            "room": 12
        },
        "r": {
            "white": null,
            "box": [
                586,
                385,
                68,
                76
            ],
            "pupil": "rig_pupil_r",
            "center": [
                620,
                422.9
            ],
            "pupilCenter": [
                620,
                422.9
            ],
            "room": 12
        }
    },
    "mouthTop": [
        512,
        469.7
    ],
    "blink": {
        "l": "rig_lid_sleep_l",
        "r": "rig_lid_sleep_r",
        "drop": 3.6
    },
    "poses": {
        "idle": {
            "arm": {
                "l": 0,
                "r": 0
            },
            "layer": {
                "l": "mid",
                "r": "mid"
            },
            "rot": 0,
            "shift": [
                0,
                0
            ],
            "drop": 0,
            "sit": false,
            "mouth": "rig_mouth_idle",
            "look": {
                "l": [
                    0,
                    0
                ],
                "r": [
                    0,
                    0
                ]
            },
            "pupil": {
                "l": [
                    1,
                    1
                ],
                "r": [
                    1,
                    1
                ]
            }
        },
        "happy": {
            "arm": {
                "l": -86,
                "r": 86
            },
            "layer": {
                "l": "back",
                "r": "back"
            },
            "rot": 0,
            "shift": [
                0,
                0
            ],
            "drop": -12.6,
            "sit": false,
            "mouth": "rig_mouth_happy",
            "lids": {
                "l": "rig_lid_happy_l",
                "r": "rig_lid_happy_r"
            }
        },
        "surprised": {
            "arm": {
                "l": -24,
                "r": 24
            },
            "layer": {
                "l": "back",
                "r": "back"
            },
            "rot": 0,
            "shift": [
                0,
                -7.2
            ],
            "drop": 0,
            "sit": false,
            "mouth": "rig_mouth_surprised",
            "look": {
                "l": [
                    0,
                    0
                ],
                "r": [
                    0,
                    0
                ]
            },
            "pupil": {
                "l": [
                    1.22,
                    1.22
                ],
                "r": [
                    1.22,
                    1.22
                ]
            }
        },
        "think": {
            "arm": {
                "l": 0,
                "r": 124
            },
            "layer": {
                "l": "mid",
                "r": "front"
            },
            "rot": -5,
            "shift": [
                0,
                0
            ],
            "drop": 0,
            "sit": false,
            "mouth": "rig_mouth_think",
            "look": {
                "l": [
                    -6.3,
                    -7.2
                ],
                "r": [
                    -6.3,
                    -7.2
                ]
            },
            "pupil": {
                "l": [
                    1,
                    1
                ],
                "r": [
                    1,
                    1
                ]
            }
        },
        "sleep": {
            "arm": {
                "l": 6,
                "r": -6
            },
            "layer": {
                "l": "mid",
                "r": "mid"
            },
            "rot": 7,
            "shift": [
                0,
                0
            ],
            "drop": 41.4,
            "sit": true,
            "mouth": "rig_mouth_sleep",
            "lids": {
                "l": "rig_lid_sleep_l",
                "r": "rig_lid_sleep_r"
            }
        }
    },
    "spots": {
        "crown": {
            "layer": "head",
            "u": 0.5,
            "v": 0.831
        },
        "top": {
            "layer": "head",
            "u": 0.5,
            "v": 0.81
        },
        "brow": {
            "layer": "head",
            "u": 0.424,
            "v": 0.703
        },
        "ear": {
            "layer": "head",
            "u": 0.685,
            "v": 0.766
        },
        "eyeLine": {
            "layer": "head",
            "u": 0.5,
            "v": 0.587
        },
        "nose": {
            "layer": "head",
            "u": 0.5,
            "v": 0.556
        },
        "mouth": {
            "layer": "head",
            "u": 0.5,
            "v": 0.511
        },
        "chest": {
            "layer": "body",
            "u": 0.43,
            "v": 0.369
        },
        "arm": {
            "layer": "body",
            "u": 0.377,
            "v": 0.36
        },
        "sideL": {
            "layer": "body",
            "u": 0.388,
            "v": 0.246
        },
        "sideR": {
            "layer": "body",
            "u": 0.612,
            "v": 0.246
        },
        "belly": {
            "layer": "body",
            "u": 0.5,
            "v": 0.294
        },
        "feet": {
            "layer": "body",
            "u": 0.5,
            "v": 0.096
        }
    },
    "maxTilt": 12
};
