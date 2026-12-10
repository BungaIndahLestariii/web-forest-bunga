(function (global) {
    "use strict";

    const WebForest = (global.WebForest = global.WebForest || {});

    const SHEET_SPRITES = {
        forest: {
            entrance: { x: 96, y: 13, w: 605, h: 485 },
            exit: { x: 855, y: 13, w: 588, h: 481 },
            platforms: [
                { x: 22, y: 515, w: 437, h: 242, surfaceRatio: 0.339 },
                { x: 496, y: 519, w: 329, h: 238, surfaceRatio: 0.332 },
                { x: 861, y: 523, w: 314, h: 234, surfaceRatio: 0.303 },
                { x: 1225, y: 520, w: 275, h: 237, surfaceRatio: 0.359 },
                { x: 172, y: 751, w: 458, h: 258, surfaceRatio: 0.353 },
                { x: 695, y: 751, w: 338, h: 255, surfaceRatio: 0.369 },
                { x: 1093, y: 756, w: 289, h: 250, surfaceRatio: 0.288 }
            ]
        },
        cave: {
            entrance: { x: 87, y: 4, w: 668, h: 420 },
            exit: { x: 1042, y: 4, w: 608, h: 420 },
            platforms: [
                { x: 69, y: 432, w: 519, h: 220, surfaceRatio: 0.364 },
                { x: 677, y: 417, w: 422, h: 234, surfaceRatio: 0.423 },
                { x: 1179, y: 434, w: 531, h: 218, surfaceRatio: 0.381 },
                { x: 41, y: 646, w: 370, h: 231, surfaceRatio: 0.346 },
                { x: 472, y: 657, w: 414, h: 213, surfaceRatio: 0.254 },
                { x: 930, y: 646, w: 387, h: 233, surfaceRatio: 0.412 },
                { x: 1378, y: 646, w: 353, h: 232, surfaceRatio: 0.384 }
            ]
        },
        dungeon: {
            entrance: { x: 44, y: 11, w: 360, h: 186 },
            exit: { x: 435, y: 17, w: 331, h: 240, surfaceRatio: 0.713 },
            platforms: [
                { x: 6, y: 269, w: 287, h: 127, surfaceRatio: 0.386 },
                { x: 314, y: 265, w: 220, h: 124, surfaceRatio: 0.492 },
                { x: 555, y: 278, w: 241, h: 112, surfaceRatio: 0.393 },
                { x: 6, y: 392, w: 221, h: 131, surfaceRatio: 0.466 },
                { x: 244, y: 403, w: 215, h: 120, surfaceRatio: 0.433 },
                { x: 478, y: 420, w: 168, h: 103, surfaceRatio: 0.379 },
                { x: 664, y: 417, w: 181, h: 106, surfaceRatio: 0.330 },
                { x: 219, y: 519, w: 207, h: 86, surfaceRatio: 0.349 },
                { x: 458, y: 519, w: 239, h: 88, surfaceRatio: 0.375 }
            ],
            ladders: {
                tall1: { x: 809, y: 62, w: 56, h: 329 },
                tall2: { x: 888, y: 113, w: 52, h: 286 },
                medium: { x: 954, y: 154, w: 48, h: 246 },
                short: { x: 1018, y: 213, w: 46, h: 186 },
                mini: { x: 922, y: 467, w: 57, h: 72 }
            }
        }
    };

    /**
     * Konfigurasi terpusat untuk 3 level (Forest, Cave, Dungeon), misi minimum kill & koin,
     * HP/nyawa player, 4 mode serangan (Fisik, Sihir Api, Sihir Salju, Pedang/Tombak),
     * efek spawn teleport baru, musuh, dan tangga panjat di dungeon.
     */
    WebForest.GAME_CONFIG = Object.freeze({
        title: "Web Forest",
        canvas: {
            elementId: "game-canvas",
            logicalWidth: 1280,
            logicalHeight: 720,
            aspectRatio: 16 / 9,
            backgroundColor: "#111827"
        },
        world: {
            width: 2560,
            height: 720,
            groundY: 610,
            groundHeight: 110,
            backgroundScale: 1.2
        },
        camera: {
            smoothSpeed: 8
        },
        player: {
            spawnX: 290,
            displayHeight: 96,
            colliderWidth: 54,
            colliderHeight: 96,
            maxHp: 5,
            defaultFacing: "right",
            defaultState: "idle",
            attackModes: ["melee", "fire", "ice", "blade"],
            defaultAttackMode: "melee",
            spawnEffectDuration: 0.95,
            physics: {
                moveSpeed: 320,
                climbSpeed: 210,
                gravity: 1650,
                jumpForce: 620,
                doubleJumpForce: 560,
                maxFallSpeed: 950,
                maxJumps: 2,
                attackDuration: 0.34,
                magicAttackDuration: 0.36,
                bladeAttackDuration: 0.36,
                shieldMoveMultiplier: 0.45,
                magicSpeed: 560
            },
            idleBreathing: {
                amplitude: 0.02,
                speed: 3.2
            },
            animations: {
                idle: {
                    assetKey: "playerIdle",
                    sourceFacing: "right",
                    fps: 1,
                    loop: true,
                    frames: [{ x: 581, y: 173, w: 165, h: 272 }]
                },
                walk: {
                    assetKey: "playerWalk",
                    sourceFacing: "right",
                    fps: 8,
                    loop: true,
                    frames: [
                        { x: 59, y: 187, w: 150, h: 236 },
                        { x: 305, y: 186, w: 151, h: 238 },
                        { x: 540, y: 187, w: 158, h: 236 },
                        { x: 818, y: 186, w: 158, h: 235 }
                    ]
                },
                jump: {
                    assetKey: "playerJump",
                    sourceFacing: "right",
                    fps: 10,
                    loop: false,
                    frames: [
                        { x: 35, y: 183, w: 156, h: 219 },
                        { x: 212, y: 170, w: 153, h: 245 },
                        { x: 392, y: 173, w: 143, h: 245 },
                        { x: 568, y: 188, w: 142, h: 222 },
                        { x: 738, y: 185, w: 147, h: 244 },
                        { x: 906, y: 185, w: 139, h: 240 }
                    ]
                },
                climb: {
                    assetKey: "playerIdle",
                    sourceFacing: "right",
                    fps: 6,
                    loop: true,
                    // Pose hadap belakang untuk animasi naik & turun tangga
                    frames: [{ x: 835, y: 172, w: 170, h: 270 }]
                },
                attack: {
                    assetKey: "playerAttack",
                    sourceFacing: "right",
                    fps: 12,
                    loop: false,
                    frames: [
                        { x: 44, y: 36, w: 199, h: 254 },
                        { x: 292, y: 37, w: 222, h: 251 },
                        { x: 567, y: 35, w: 244, h: 252 },
                        { x: 835, y: 35, w: 214, h: 254 }
                    ]
                },
                magicFire: {
                    assetKey: "playerMagic",
                    sourceFacing: "right",
                    fps: 8,
                    loop: false,
                    frames: [
                        { x: 279, y: 187, w: 224, h: 235 },
                        { x: 803, y: 189, w: 268, h: 233 }
                    ]
                },
                magicIce: {
                    assetKey: "playerMagic",
                    sourceFacing: "right",
                    fps: 8,
                    loop: false,
                    frames: [
                        { x: 24, y: 187, w: 250, h: 235 },
                        { x: 508, y: 186, w: 295, h: 236 }
                    ]
                },
                blade: {
                    assetKey: "playerBlade",
                    sourceFacing: "right",
                    fps: 12,
                    loop: false,
                    frames: [
                        { x: 16, y: 184, w: 257, h: 238 },
                        { x: 302, y: 184, w: 228, h: 238 },
                        { x: 559, y: 184, w: 273, h: 239 },
                        { x: 866, y: 184, w: 167, h: 239 }
                    ]
                },
                shield: {
                    assetKey: "playerAttack",
                    sourceFacing: "left",
                    fps: 10,
                    loop: true,
                    frames: [
                        { x: 46, y: 320, w: 195, h: 255 },
                        { x: 329, y: 320, w: 169, h: 255 },
                        { x: 574, y: 319, w: 193, h: 256 },
                        { x: 857, y: 319, w: 157, h: 257 }
                    ]
                },
                hurt: {
                    assetKey: "playerHurt",
                    sourceFacing: "right",
                    fps: 9,
                    loop: true,
                    frames: [
                        { x: 56, y: 39, w: 251, h: 321 },
                        { x: 403, y: 41, w: 267, h: 319 },
                        { x: 763, y: 37, w: 282, h: 323 }
                    ]
                },
                dead: {
                    assetKey: "playerHurt",
                    sourceFacing: "right",
                    fps: 4,
                    loop: false,
                    frames: [
                        { x: 34, y: 360, w: 306, h: 317 },
                        { x: 377, y: 360, w: 325, h: 318 },
                        { x: 738, y: 360, w: 310, h: 320 }
                    ]
                }
            },
            spawnFrames: [
                { x: 46, y: 650, w: 230, h: 260 },
                { x: 353, y: 622, w: 218, h: 287 },
                { x: 662, y: 621, w: 222, h: 288 },
                { x: 975, y: 617, w: 215, h: 292 },
                { x: 1284, y: 597, w: 216, h: 313 }
            ]
        },
        enemies: {
            snowmanGuard: {
                displayHeight: 106,
                colliderWidth: 56,
                colliderHeight: 102,
                speed: 78,
                hp: 2,
                animations: {
                    walk: {
                        assetKey: "enemyGuardWalk",
                        sourceFacing: "right",
                        fps: 8,
                        loop: true,
                        frames: [
                            { x: 104, y: 28, w: 187, h: 241 },
                            { x: 505, y: 28, w: 190, h: 241 },
                            { x: 106, y: 292, w: 185, h: 235 },
                            { x: 498, y: 292, w: 186, h: 233 },
                            { x: 110, y: 559, w: 179, h: 227 },
                            { x: 499, y: 556, w: 182, h: 229 },
                            { x: 117, y: 816, w: 184, h: 227 },
                            { x: 492, y: 815, w: 185, h: 228 }
                        ]
                    }
                }
            },
            snowmanWarrior: {
                displayHeight: 108,
                colliderWidth: 58,
                colliderHeight: 104,
                speed: 96,
                hp: 2,
                animations: {
                    walk: {
                        assetKey: "enemyWarriorWalk",
                        sourceFacing: "left",
                        fps: 7,
                        loop: true,
                        frames: [
                            { x: 47, y: 45, w: 344, h: 450 },
                            { x: 465, y: 46, w: 334, h: 457 },
                            { x: 49, y: 577, w: 335, h: 442 },
                            { x: 453, y: 579, w: 328, h: 437 }
                        ]
                    }
                }
            }
        },
        levels: [
            {
                id: "forest",
                number: 1,
                name: "Forest",
                title: "Level 1: Sunset Snowfall Forest",
                backgroundKey: "forest",
                sheetKey: "sheetForest",
                spawnX: 290,
                objective: { minKills: 3, minCoins: 10 },
                entrance: {
                    x: 44,
                    height: 230,
                    src: SHEET_SPRITES.forest.entrance
                },
                exit: {
                    x: 2245,
                    height: 230,
                    src: SHEET_SPRITES.forest.exit
                },
                platforms: [
                    { x: 420, y: 495, width: 235, sprite: SHEET_SPRITES.forest.platforms[0] },
                    { x: 735, y: 405, width: 210, sprite: SHEET_SPRITES.forest.platforms[1] },
                    { x: 1030, y: 320, width: 215, sprite: SHEET_SPRITES.forest.platforms[2] },
                    { x: 1320, y: 465, width: 250, sprite: SHEET_SPRITES.forest.platforms[4] },
                    { x: 1640, y: 380, width: 220, sprite: SHEET_SPRITES.forest.platforms[5] },
                    { x: 1935, y: 485, width: 205, sprite: SHEET_SPRITES.forest.platforms[3] }
                ],
                ladders: [],
                groundCoins: [410, 650, 950, 1230, 1580, 1870, 2145],
                enemies: [
                    { type: "snowmanGuard", surface: "ground", x: 760, minX: 620, maxX: 980 },
                    { type: "snowmanWarrior", surface: "ground", x: 1540, minX: 1380, maxX: 1840 },
                    { type: "snowmanGuard", surface: "platform", platformIndex: 0 },
                    { type: "snowmanWarrior", surface: "platform", platformIndex: 3 },
                    { type: "snowmanGuard", surface: "platform", platformIndex: 4 }
                ]
            },
            {
                id: "cave",
                number: 2,
                name: "Cave",
                title: "Level 2: Luminous Crystal Cave",
                backgroundKey: "cave",
                sheetKey: "sheetCave",
                spawnX: 325,
                objective: { minKills: 4, minCoins: 12 },
                entrance: {
                    x: 40,
                    height: 228,
                    src: SHEET_SPRITES.cave.entrance
                },
                exit: {
                    x: 2235,
                    height: 228,
                    src: SHEET_SPRITES.cave.exit
                },
                platforms: [
                    { x: 430, y: 490, width: 250, sprite: SHEET_SPRITES.cave.platforms[0] },
                    { x: 760, y: 400, width: 225, sprite: SHEET_SPRITES.cave.platforms[1] },
                    { x: 1065, y: 315, width: 245, sprite: SHEET_SPRITES.cave.platforms[2] },
                    { x: 1385, y: 455, width: 220, sprite: SHEET_SPRITES.cave.platforms[3] },
                    { x: 1675, y: 365, width: 235, sprite: SHEET_SPRITES.cave.platforms[4] },
                    { x: 1965, y: 475, width: 220, sprite: SHEET_SPRITES.cave.platforms[5] }
                ],
                ladders: [],
                groundCoins: [420, 680, 960, 1290, 1610, 1890, 2150],
                enemies: [
                    { type: "snowmanWarrior", surface: "ground", x: 820, minX: 640, maxX: 1060 },
                    { type: "snowmanGuard", surface: "ground", x: 1480, minX: 1300, maxX: 1700 },
                    { type: "snowmanWarrior", surface: "ground", x: 1960, minX: 1780, maxX: 2150 },
                    { type: "snowmanWarrior", surface: "platform", platformIndex: 0 },
                    { type: "snowmanGuard", surface: "platform", platformIndex: 2 },
                    { type: "snowmanWarrior", surface: "platform", platformIndex: 4 }
                ]
            },
            {
                id: "dungeon",
                number: 3,
                name: "Dungeon",
                title: "Level 3: Mystic Icebound Dungeon",
                backgroundKey: "dungeon",
                sheetKey: "sheetDungeon",
                spawnX: 325,
                spawnOnSurface: false,
                objective: { minKills: 4, minCoins: 12 },
                entrance: {
                    x: 42,
                    height: 192, // Dasar salju pintu masuk menapak tepat di atas groundY = 610
                    walkable: false,
                    src: SHEET_SPRITES.dungeon.entrance
                },
                exit: {
                    x: 2175,
                    surfaceY: 420, // Pulau pintu EXIT terangkat, dicapai melalui tangga panjang dari ground
                    height: 230,
                    walkable: true,
                    src: SHEET_SPRITES.dungeon.exit
                },
                platforms: [
                    { x: 430, y: 485, width: 255, sprite: SHEET_SPRITES.dungeon.platforms[0] },
                    { x: 745, y: 365, width: 230, sprite: SHEET_SPRITES.dungeon.platforms[1] },
                    { x: 1035, y: 275, width: 245, sprite: SHEET_SPRITES.dungeon.platforms[2] },
                    { x: 1335, y: 460, width: 250, sprite: SHEET_SPRITES.dungeon.platforms[3] },
                    { x: 1525, y: 340, width: 245, sprite: SHEET_SPRITES.dungeon.platforms[4] },
                    { x: 1875, y: 480, width: 225, sprite: SHEET_SPRITES.dungeon.platforms[8] }
                ],
                ladders: [
                    // Tangga 1: dari ground (610) naik ke flying platform 0 (485)
                    { x: 535, topY: 485, bottomY: 610, width: 44, sprite: SHEET_SPRITES.dungeon.ladders.short },
                    // Tangga 2: dari ground (610) naik ke flying platform 3 (460)
                    { x: 1435, topY: 460, bottomY: 610, width: 46, sprite: SHEET_SPRITES.dungeon.ladders.medium },
                    // Tangga 3: dari flying platform 3 (460) naik ke flying platform 4 (340)
                    { x: 1545, topY: 340, bottomY: 460, width: 44, sprite: SHEET_SPRITES.dungeon.ladders.short },
                    // Tangga 4: dari ground (610) naik langsung ke pulau Pintu Keluar EXIT (420)
                    { x: 2215, topY: 420, bottomY: 610, width: 48, sprite: SHEET_SPRITES.dungeon.ladders.tall1 }
                ],
                groundCoins: [400, 650, 950, 1250, 1620, 1890, 2130],
                enemies: [
                    { type: "snowmanGuard", surface: "ground", x: 840, minX: 640, maxX: 1080 },
                    { type: "snowmanWarrior", surface: "ground", x: 1320, minX: 1120, maxX: 1580 },
                    { type: "snowmanWarrior", surface: "ground", x: 1920, minX: 1700, maxX: 2150 },
                    { type: "snowmanWarrior", surface: "platform", platformIndex: 0 },
                    { type: "snowmanGuard", surface: "platform", platformIndex: 2 },
                    { type: "snowmanWarrior", surface: "platform", platformIndex: 4 }
                ]
            }
        ],
        loop: {
            maxDeltaTime: 0.05
        },
        scene: {
            activeLevelIndex: 0
        },
        assets: {
            images: {
                forest: "background/Whimsical Sunset Snowfall Forest.png",
                cave: "background/Luminous Crystal Cavern Waterfall.png",
                dungeon: "background/Mystic Icebound Dungeon Hall.png",
                sheetForest: "background/Magical Ice Platformer Asset Sheet.png",
                sheetCave: "background/Icy Cave Portal and Platform Asset Sheet.png",
                sheetDungeon: "background/Icy Fantasy Tileset with Five Ladders (1).png",
                playerIdle: "player/a_create_image_idle_cy.png",
                playerWalk: "player/a_create_animated_gif_.png",
                playerJump: "player/a_create_image___jump_.png",
                playerAttack: "player/b_create_image___attac.png",
                playerMagic: "player/1796449327718-57d0574e-0d03-49b5-a7a5-fa395c209e2f-01a244b8-d952-7163-899c-29d2cc43ab65.png",
                playerBlade: "player/1796449157032-0717cd29-86da-44aa-87db-022a8b6ff323-01a244b6-70a1-7459-8b5e-d4cfa2b7ab61.png",
                playerHurt: "player/b_create_image___hurt_.png",
                playerTeleport: "player/Neon Penguin Knight Teleport Sequence (1).png",
                enemyGuardWalk: "enemy/a_create_animated_gif_ (2).png",
                enemyWarriorWalk: "enemy/b_create_animated_gif_.png"
            },
            keyOutBlackBorderKeys: [],
            backgroundMeta: {
                forest: { floorRatio: 0.813 },
                cave: { floorRatio: 0.808 },
                dungeon: { floorRatio: 0.834 }
            }
        }
    });
})(window);
