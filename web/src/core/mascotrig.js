// 由 tools/mascot-parts.py 產生，不要手改；換了小熊圖就重跑那支工具。
// 座標都是 1024 那張圖上的像素、y 往下。parts 是每一片的框 [x, y, 寬, 高]；
// eyes 的 room 是瞳孔在眼白裡往旁邊還有幾個像素可以移；mouthTop 是嘴接著鼻子的那一點（嘴張開時從這裡往下拉）；
// poses 是每個表情用哪幾片：rot、shift 是頭繞著 neck 逆時針歪幾度、再移多少，
// look 是瞳孔比待機時偏多少、pupil 是瞳孔的大小比例，lids 是閉著的眼睛那兩道弧線。
export const RIG = {
    "size": 1024,
    "neck": [512.0, 454.0],
    "parts": {
        "rig_base_happy": [194, 99, 717, 843],
        "rig_base_sleep": [200, 99, 624, 792],
        "rig_base_surprised": [275, 99, 544, 828],
        "rig_base_think": [219, 93, 640, 833],
        "rig_body": [275, 422, 474, 504],
        "rig_eye_l": [369, 287, 73, 75],
        "rig_eye_r": [580, 276, 73, 75],
        "rig_head": [278, 99, 451, 357],
        "rig_lid_happy_l": [373, 298, 76, 52],
        "rig_lid_happy_r": [578, 282, 74, 52],
        "rig_lid_sleep_l": [370, 314, 77, 48],
        "rig_lid_sleep_r": [573, 288, 77, 47],
        "rig_mouth_happy": [475, 364, 84, 42],
        "rig_mouth_idle": [486, 364, 73, 47],
        "rig_mouth_sleep": [484, 364, 70, 34],
        "rig_mouth_surprised": [498, 364, 39, 54],
        "rig_mouth_think": [481, 364, 57, 34],
        "rig_pupil_l": [387, 299, 50, 52],
        "rig_pupil_r": [586, 292, 50, 50]
    },
    "eyes": {
        "l": {
            "white": "rig_eye_l",
            "pupil": "rig_pupil_l",
            "center": [405.5, 324.5],
            "pupilCenter": [411.0, 326.0],
            "room": 8.5
        },
        "r": {
            "white": "rig_eye_r",
            "pupil": "rig_pupil_r",
            "center": [616.5, 313.5],
            "pupilCenter": [611.0, 317.0],
            "room": 8.5
        }
    },
    "mouthTop": [516.5, 366],
    "blink": {
        "l": "rig_lid_sleep_l",
        "r": "rig_lid_sleep_r",
        "drop": 6
    },
    "poses": {
        "idle": {
            "base": "rig_body",
            "head": "rig_head",
            "rot": 0.0,
            "shift": [0.0, 0.0],
            "mouth": "rig_mouth_idle",
            "look": {
                "l": [0.0, 0.0],
                "r": [0.0, 0.0]
            },
            "pupil": {
                "l": [1.0, 1.0],
                "r": [1.0, 1.0]
            }
        },
        "happy": {
            "base": "rig_base_happy",
            "head": null,
            "rot": 0.0,
            "shift": [0.0, 0.0],
            "mouth": "rig_mouth_happy",
            "lids": {
                "l": "rig_lid_happy_l",
                "r": "rig_lid_happy_r"
            }
        },
        "surprised": {
            "base": "rig_base_surprised",
            "head": null,
            "rot": 0.0,
            "shift": [0.0, 0.0],
            "mouth": "rig_mouth_surprised",
            "look": {
                "l": [3.0, -0.5],
                "r": [-2.0, -0.5]
            },
            "pupil": {
                "l": [0.77, 0.74],
                "r": [0.77, 0.74]
            }
        },
        "think": {
            "base": "rig_base_think",
            "head": null,
            "rot": 2.43,
            "shift": [5.2, -0.2],
            "mouth": "rig_mouth_think",
            "look": {
                "l": [2.3, -7.7],
                "r": [13.3, -10.7]
            },
            "pupil": {
                "l": [0.98, 0.93],
                "r": [0.98, 0.93]
            }
        },
        "sleep": {
            "base": "rig_base_sleep",
            "head": null,
            "rot": 0.0,
            "shift": [0.0, 0.0],
            "mouth": "rig_mouth_sleep",
            "lids": {
                "l": "rig_lid_sleep_l",
                "r": "rig_lid_sleep_r"
            }
        }
    }
};
