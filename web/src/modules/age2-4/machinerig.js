// 由 tools/machine-rig.py 產生，不要手改；要改機械的樣子、關節、範圍改 tools/paper-scenes/machines.js 再重跑那支工具。
// 每台機械的座標都是它自己的設計座標（像素、原點左上、y 往下）：size 是整個框、ground 是輪子和履帶底的 y、
// origin 是「這台站在哪」的那一點、unit 是幾個像素＝工地畫面的 1 S、bounds 是休息姿勢有顏色的範圍 [x0, y0, x1, y1]。
// joints：關節。hinge 繞 at 轉（逆時針為正、度，0＝畫出來的休息姿勢，min／max 是範圍；spin＝輪子，沒有範圍）；
//         slide 沿 axis（單位向量）滑（min／max 是像素）；parent＝掛在哪個關節底下。
// parts：照疊放順序（後 → 前）。art 是圖（web/assets/site/），box 是它在設計框裡的 [x, y, 寬, 高]，chain 是從車子本身到這一片
//        要經過哪幾個關節（外 → 內）。strut＝一支油壓缸：缸筒釘在 from、活塞桿的頭釘在 to（to 跟著 strut.joint 轉），
//        cyl／rod 是兩段各多長，App 用兩個色塊畫。slot＝ App 自己放東西的空位（鏟斗、車斗裡的土）。
// points：特別的點（休息姿勢時在 at，跟著 chain 動）。props：道具，一樣一張圖，size 是那張圖的大小（同一個 unit），
//         ring／top 是圖上的點（箱子的吊環頂、鉤子接繩子的地方和勾住吊環的地方）。
export const MachineRig = {
 "version": 1,
 "digger": {
  "size": [
   2000,
   1400
  ],
  "ground": 1340,
  "origin": [
   570,
   1340
  ],
  "unit": 1000,
  "bounds": [
   120,
   86,
   1916,
   1340
  ],
  "joints": {
   "house": {
    "type": "hinge",
    "parent": null,
    "at": [
     570,
     1090
    ],
    "min": -3,
    "max": 2
   },
   "boom": {
    "type": "hinge",
    "parent": "house",
    "at": [
     890,
     840
    ],
    "min": -53,
    "max": 27
   },
   "stick": {
    "type": "hinge",
    "parent": "boom",
    "at": [
     1638.6,
     255.1
    ],
    "min": -46,
    "max": 96
   },
   "bucket": {
    "type": "hinge",
    "parent": "stick",
    "at": [
     1768.8,
     993.7
    ],
    "min": -140,
    "max": 90
   }
  },
  "parts": [
   {
    "id": "stick_strut",
    "chain": [
     "house",
     "boom"
    ],
    "strut": {
     "joint": "stick",
     "from": [
      1162.3,
      478.8
     ],
     "to": [
      1615.2,
      122.2
     ],
     "cyl": 377,
     "rod": 377
    }
   },
   {
    "id": "boom_strut",
    "chain": [
     "house"
    ],
    "strut": {
     "joint": "boom",
     "from": [
      942,
      1010
     ],
     "to": [
      1078.7,
      613
     ],
     "cyl": 277,
     "rod": 277
    }
   },
   {
    "id": "boom",
    "art": "mach_digger_boom",
    "box": [
     810,
     199,
     885,
     721
    ],
    "chain": [
     "house",
     "boom"
    ]
   },
   {
    "id": "track",
    "art": "mach_digger_track",
    "box": [
     118,
     1076,
     904,
     266
    ],
    "chain": []
   },
   {
    "id": "house",
    "art": "mach_digger_house",
    "box": [
     158,
     568,
     834,
     534
    ],
    "chain": [
     "house"
    ]
   },
   {
    "id": "bucket_strut",
    "chain": [
     "house",
     "boom",
     "stick"
    ],
    "strut": {
     "joint": "bucket",
     "from": [
      1694.2,
      397.6
     ],
     "to": [
      1835.1,
      998.7
     ],
     "cyl": 514,
     "rod": 514
    }
   },
   {
    "id": "stick",
    "art": "mach_digger_stick",
    "box": [
     1577,
     84,
     234,
     952
    ],
    "chain": [
     "house",
     "boom",
     "stick"
    ]
   },
   {
    "id": "load",
    "slot": true,
    "chain": [
     "house",
     "boom",
     "stick",
     "bucket"
    ]
   },
   {
    "id": "bucket",
    "art": "mach_digger_bucket",
    "box": [
     1644,
     944,
     274,
     282
    ],
    "chain": [
     "house",
     "boom",
     "stick",
     "bucket"
    ]
   }
  ],
  "points": {
   "tip": {
    "at": [
     1643.4,
     1209.8
    ],
    "chain": [
     "house",
     "boom",
     "stick",
     "bucket"
    ]
   },
   "mouth": {
    "at": [
     1682.8,
     1075.2
    ],
    "chain": [
     "house",
     "boom",
     "stick",
     "bucket"
    ]
   },
   "wrist": {
    "at": [
     1768.8,
     993.7
    ],
    "chain": [
     "house",
     "boom",
     "stick"
    ]
   },
   "elbow": {
    "at": [
     1638.6,
     255.1
    ],
    "chain": [
     "house",
     "boom"
    ]
   },
   "shoulder": {
    "at": [
     890,
     840
    ],
    "chain": [
     "house"
    ]
   }
  },
  "info": {
   "L1": 950,
   "L2": 750,
   "boomRest": 38,
   "stickRest": -80,
   "bucketRest": -110,
   "mouthTilt": -106.3
  }
 },
 "dozer": {
  "size": [
   1500,
   930
  ],
  "ground": 850,
  "origin": [
   610,
   850
  ],
  "unit": 1000,
  "bounds": [
   150,
   60,
   1319,
   850
  ],
  "joints": {
   "wheel1": {
    "type": "hinge",
    "parent": null,
    "at": [
     280,
     735
    ],
    "spin": true
   },
   "wheel2": {
    "type": "hinge",
    "parent": null,
    "at": [
     610,
     735
    ],
    "spin": true
   },
   "wheel3": {
    "type": "hinge",
    "parent": null,
    "at": [
     940,
     735
    ],
    "spin": true
   },
   "lift": {
    "type": "hinge",
    "parent": null,
    "at": [
     670,
     680
    ],
    "min": 0,
    "max": 9
   }
  },
  "parts": [
   {
    "id": "track",
    "art": "mach_dozer_track",
    "box": [
     148,
     618,
     924,
     234
    ],
    "chain": []
   },
   {
    "id": "wheel1",
    "art": "mach_dozer_wheel",
    "box": [
     204,
     659,
     152,
     152
    ],
    "chain": [
     "wheel1"
    ]
   },
   {
    "id": "wheel2",
    "art": "mach_dozer_wheel",
    "box": [
     534,
     659,
     152,
     152
    ],
    "chain": [
     "wheel2"
    ]
   },
   {
    "id": "wheel3",
    "art": "mach_dozer_wheel",
    "box": [
     864,
     659,
     152,
     152
    ],
    "chain": [
     "wheel3"
    ]
   },
   {
    "id": "lift_strut",
    "chain": [],
    "strut": {
     "joint": "lift",
     "from": [
      950,
      410
     ],
     "to": [
      1176,
      520
     ],
     "cyl": 189,
     "rod": 189
    }
   },
   {
    "id": "body",
    "art": "mach_dozer_body",
    "box": [
     208,
     58,
     804,
     604
    ],
    "chain": []
   },
   {
    "id": "arm",
    "art": "mach_dozer_arm",
    "box": [
     628,
     638,
     576,
     96
    ],
    "chain": [
     "lift"
    ]
   },
   {
    "id": "blade",
    "art": "mach_dozer_blade",
    "box": [
     1132,
     437,
     189,
     415
    ],
    "chain": [
     "lift"
    ]
   }
  ],
  "points": {
   "blade": {
    "at": [
     1322,
     850
    ],
    "chain": [
     "lift"
    ]
   },
   "top": {
    "at": [
     1200,
     436
    ],
    "chain": [
     "lift"
    ]
   }
  },
  "info": {
   "wheelRadius": 74
  }
 },
 "crane": {
  "size": [
   1650,
   1440
  ],
  "ground": 1380,
  "origin": [
   800,
   1380
  ],
  "unit": 1000,
  "bounds": [
   150,
   99,
   1500,
   1380
  ],
  "joints": {
   "luff": {
    "type": "hinge",
    "parent": null,
    "at": [
     430,
     832
    ],
    "min": -30,
    "max": 12
   },
   "ext1": {
    "type": "slide",
    "parent": "luff",
    "axis": [
     0.76604,
     -0.64279
    ],
    "min": 0,
    "max": 700
   },
   "ext2": {
    "type": "slide",
    "parent": "ext1",
    "axis": [
     0.76604,
     -0.64279
    ],
    "min": 0,
    "max": 700
   }
  },
  "parts": [
   {
    "id": "boom2",
    "art": "mach_crane_boom2",
    "box": [
     599,
     97,
     699,
     599
    ],
    "chain": [
     "luff",
     "ext1",
     "ext2"
    ]
   },
   {
    "id": "boom1",
    "art": "mach_crane_boom1",
    "box": [
     562,
     153,
     669,
     576
    ],
    "chain": [
     "luff",
     "ext1"
    ]
   },
   {
    "id": "luff_strut",
    "chain": [],
    "strut": {
     "joint": "luff",
     "from": [
      730,
      960
     ],
     "to": [
      843.8,
      516.1
     ],
     "cyl": 279,
     "rod": 279
    }
   },
   {
    "id": "boom0",
    "art": "mach_crane_boom0",
    "box": [
     368,
     156,
     855,
     739
    ],
    "chain": [
     "luff"
    ]
   },
   {
    "id": "chassis",
    "art": "mach_crane_chassis",
    "box": [
     148,
     798,
     1354,
     584
    ],
    "chain": []
   },
   {
    "id": "turret",
    "art": "mach_crane_turret",
    "box": [
     278,
     718,
     544,
     408
    ],
    "chain": []
   }
  ],
  "points": {
   "tip": {
    "at": [
     1253.5,
     141
    ],
    "chain": [
     "luff",
     "ext1",
     "ext2"
    ]
   },
   "pivot": {
    "at": [
     430,
     832
    ],
    "chain": []
   }
  },
  "info": {
   "boomRest": 40,
   "reach0": 1075
  }
 },
 "truck": {
  "size": [
   960,
   800
  ],
  "ground": 720,
  "origin": [
   480,
   720
  ],
  "unit": 1000,
  "bounds": [
   32,
   200,
   920,
   720
  ],
  "joints": {
   "wheelR": {
    "type": "hinge",
    "parent": null,
    "at": [
     230,
     624
    ],
    "spin": true
   },
   "wheelF": {
    "type": "hinge",
    "parent": null,
    "at": [
     730,
     624
    ],
    "spin": true
   }
  },
  "parts": [
   {
    "id": "bed_back",
    "art": "mach_truck_bed_back",
    "box": [
     41,
     198,
     570,
     284
    ],
    "chain": []
   },
   {
    "id": "load",
    "slot": true,
    "chain": []
   },
   {
    "id": "bed_front",
    "art": "mach_truck_bed_front",
    "box": [
     30,
     266,
     592,
     260
    ],
    "chain": []
   },
   {
    "id": "body",
    "art": "mach_truck_body",
    "box": [
     58,
     248,
     864,
     330
    ],
    "chain": []
   },
   {
    "id": "wheel_r",
    "art": "mach_truck_wheel",
    "box": [
     132,
     526,
     196,
     196
    ],
    "chain": [
     "wheelR"
    ]
   },
   {
    "id": "wheel_f",
    "art": "mach_truck_wheel",
    "box": [
     632,
     526,
     196,
     196
    ],
    "chain": [
     "wheelF"
    ]
   }
  ],
  "points": {
   "bedL": {
    "at": [
     60,
     220
    ],
    "chain": []
   },
   "bedR": {
    "at": [
     590,
     510
    ],
    "chain": []
   },
   "rim": {
    "at": [
     330,
     268
    ],
    "chain": []
   }
  },
  "info": {
   "wheelRadius": 96
  }
 },
 "props": {
  "dirt_heap": {
   "art": "mach_dirt_heap",
   "size": [
    700,
    400
   ]
  },
  "dirt_load": {
   "art": "mach_dirt_load",
   "size": [
    300,
    170
   ]
  },
  "dirt_clump": {
   "art": "mach_dirt_clump",
   "size": [
    90,
    80
   ]
  },
  "crate_red": {
   "art": "mach_crate_red",
   "size": [
    280,
    320
   ],
   "ring": [
    140,
    36
   ]
  },
  "crate_yellow": {
   "art": "mach_crate_yellow",
   "size": [
    280,
    320
   ],
   "ring": [
    140,
    36
   ]
  },
  "crate_blue": {
   "art": "mach_crate_blue",
   "size": [
    280,
    320
   ],
   "ring": [
    140,
    36
   ]
  },
  "crate_green": {
   "art": "mach_crate_green",
   "size": [
    280,
    320
   ],
   "ring": [
    140,
    36
   ]
  },
  "hook": {
   "art": "mach_hook",
   "size": [
    150,
    240
   ],
   "ring": [
    75,
    188
   ],
   "top": [
    75,
    14
   ]
  }
 }
};
