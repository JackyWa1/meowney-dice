(() => {
  'use strict';

  /* =========================================================
     1. ELEMENTS, RARITIES, MAP NODE METADATA & DROP TABLES
     ========================================================= */
  const ELEMENTS = {
    fire:    { key: 'fire',    name: '烈焰', short: '火', color: '#FF4D00' },
    ice:     { key: 'ice',     name: '冰霜', short: '冰', color: '#00F0FF' },
    wind:    { key: 'wind',    name: '疾風', short: '風', color: '#00FF9D' },
    earth:   { key: 'earth',   name: '大地', short: '地', color: '#FFB800' },
    light:   { key: 'light',   name: '聖光', short: '光', color: '#FFF3B0' },
    dark:    { key: 'dark',    name: '暗影', short: '暗', color: '#B026FF' },
    wild:    { key: 'wild',    name: '萬能', short: '萬', color: '#FFF3B0' },
    neutral: { key: 'neutral', name: '無色', short: '無', color: '#A0AEC0' }
  };

  const DIE_FACES = ['fire', 'ice', 'wind', 'earth', 'light', 'dark'];

  const CARD_RARITY_META = {
    common:    { label: '普通', cls: 'rarity-badge-common' },
    rare:      { label: '稀有', cls: 'rarity-badge-rare' },
    epic:      { label: '史詩', cls: 'rarity-badge-epic' },
    legendary: { label: '傳說', cls: 'rarity-badge-legendary' },
    curse:     { label: '詛咒', cls: 'rarity-badge-curse' }
  };

  const NODE_TYPE_META = {
    monster: { icon: '🔴', short: '普通怪', color: '#FF4D00' },
    elite:   { icon: '🟣', short: '精英怪', color: '#B026FF' },
    shop:    { icon: '🟢', short: '紙箱商店', color: '#00FF9D' },
    event:   { icon: '🔵', short: '神秘奇遇', color: '#00F0FF' },
    camp:    { icon: '🟡', short: '聖火營地', color: '#FFB800' },
    chest:   { icon: '🟠', short: '奧術寶箱', color: '#FF9500' },
    boss:    { icon: '💀', short: '守關 Boss', color: '#FFB800' }
  };

  const DROP_RATE_TABLES = {
    1: [ ['common', 0.76], ['rare', 0.24] ],
    2: [ ['rare', 0.56], ['epic', 0.36], ['common', 0.05], ['legendary', 0.03] ],
    3: [ ['epic', 0.52], ['legendary', 0.36], ['rare', 0.12] ]
  };

  /* =========================================================
     2. POTIONS & SHOP SERVICES DATA
     ========================================================= */
  const POTION_DB = [
    {
      id: 'heal_potion_m',
      name: '回復生命貓草藥水',
      short: '回22血',
      icon: '🧪',
      color: '#00FF9D',
      basePrice: 25,
      healAmt: 22,
      desc: '立即回復 22 HP（探索或戰鬥中均可使用）'
    },
    {
      id: 'wild_stardust_potion',
      name: '萬能星塵瓶',
      short: '萬能骰',
      icon: '🌟',
      color: '#FFF3B0',
      basePrice: 38,
      desc: '戰鬥中使用：即時將 1 粒普通未冰凍骰子轉化為【✨萬能骰】（並自動鎖定）！'
    },
    {
      id: 'explosive_potion',
      name: '爆裂煉金劑',
      short: '爆傷16',
      icon: '💥',
      color: '#FF4D00',
      basePrice: 30,
      dmg: 16,
      desc: '戰鬥中使用：對敵人造成 16 點無視護甲烈焰爆發傷害並灼燒 1 張牌！'
    },
    {
      id: 'frost_bomb_potion',
      name: '急凍凝膠瓶',
      short: '冰封2骰',
      icon: '❄️',
      color: '#00F0FF',
      basePrice: 32,
      freezeCount: 2,
      blockAmt: 8,
      desc: '戰鬥中使用：即時冰凍敵方 2 粒骰子並獲得 8 點護盾！'
    }
  ];
  const COMBAT_POTION_IDS = ['heal_potion_m', 'wild_stardust_potion', 'explosive_potion', 'frost_bomb_potion'];

  const SHOP_SERVICES = {
    upgradePrice: 35,
    enchantPrice: 45,
    exorcisePrice: 35,
    ballPrice: 45,
    healPotionId: 'heal_potion_m',
    cardRewardSkipGold: 15,
    replaceDepositGold: 10
  };

  /* =========================================================
     2B. PLINKO SPECIAL SLIME BALLS (4 Collectible Balls)
     ========================================================= */
  const PLINKO_BALLS = {
    normal: {
      id: 'normal', icon: '🟢', name: '普通奧術史萊姆', short: '🟢 普通',
      color: '#00FF9D', glow: 'rgba(0, 255, 157, 0.7)',
      gravityScale: 1.0, bounceScale: 1.0, magnetRadius: 0, splitHalf: false,
      desc: '標準彈性與重力，手感均衡且容易瞄準。'
    },
    split: {
      id: 'split', icon: '🟣', name: '分裂史萊姆', short: '🟣 分裂',
      color: '#B026FF', glow: 'rgba(176, 38, 255, 0.8)',
      gravityScale: 1.0, bounceScale: 1.02, magnetRadius: 0, splitHalf: true,
      desc: '跌過釘陣一半高度時一分為二，雙球掃蕩更多金幣／治癒／護甲釘（最先落底者決定路線）。'
    },
    magnet: {
      id: 'magnet', icon: '🧲', name: '磁力史萊姆', short: '🧲 磁力',
      color: '#00F0FF', glow: 'rgba(0, 240, 255, 0.85)',
      gravityScale: 0.96, bounceScale: 0.98, magnetRadius: 40, splitHalf: false,
      desc: '下落時附帶霓虹磁場圈，自動吸附觸發周邊一定範圍內的金幣、治癒與護甲釘！'
    },
    heavy: {
      id: 'heavy', icon: '⚙️', name: '重裝鐵球', short: '⚙️ 重裝',
      color: '#FFB800', glow: 'rgba(255, 184, 0, 0.85)',
      gravityScale: 1.42, bounceScale: 0.25, magnetRadius: 0, splitHalf: false,
      desc: '高重力低反彈，沿瞄準垂直軌跡筆直下落，適合殘血時精準狙擊營地與商店！'
    }
  };
  const ALL_PLINKO_BALL_IDS = Object.keys(PLINKO_BALLS);

  /* =========================================================
     3. CHARACTER CLASSES & COOLDOWN SKILLS (7 Classes)
     ========================================================= */
  const CLASS_DB = {
    dauntless: {
      id: 'dauntless', icon: '🛡️', name: '鐵壁貓騎士', archetype: '物理護盾流（預設）', maxHp: 70, baseDiceCount: 5,
      passiveName: '鐵壁戰意',
      passiveDesc: '每回合開始獲得 3 點護盾，配合猛擊易傷與衝鋒雙倍爆破穩定推關。',
      starterDeck: ['earth_wall', 'fire_strike', 'wind_jab', 'pair_hit'],
      skills: [
        {
          id: 'bash', name: '猛擊', maxCd: 2,
          desc: '造成 6 傷害＋施加 2 回合【易傷】(+40%受傷)',
          use(ctx) {
            ctx.dealDamage('player', 'enemy', 6, '', ['earth']);
            ctx.applyVulnerable('enemy', 2);
            ctx.playSfx('attack', true);
            return '發動主動技能【猛擊】：造成 6 傷害並施加 2 回合易傷（受傷害+40%）！';
          }
        },
        {
          id: 'charge', name: '衝鋒', maxCd: 3,
          desc: '使下一張打出的攻擊牌造成【雙倍傷害】！',
          use(ctx) {
            ctx.grantDoubleAttack();
            ctx.playSfx('utility');
            return '發動主動技能【衝鋒】：下一張攻擊牌將造成 2 倍傷害！';
          }
        }
      ]
    },
    oracle: {
      id: 'oracle', icon: '🔮', name: '星象貓占卜師', archetype: '操控骰面流派', maxHp: 64, baseDiceCount: 5,
      passiveName: '星象預知',
      passiveDesc: '每回合額外 +1 次重擲；可用主動技直接同調優勢元素或點化萬能骰。',
      starterDeck: ['light_grace', 'ice_chip', 'fortune_wheel', 'pair_hit'],
      skills: [
        {
          id: 'align_dice', name: '命運同調', maxCd: 2,
          desc: '將 1 粒未鎖定骰子變為場上最多數的元素（湊組合！）',
          use(ctx) {
            ctx.alignOneDie();
            ctx.playSfx('utility');
            return '發動【命運同調】：已將 1 粒骰子同調為優勢元素！';
          }
        },
        {
          id: 'astral_enlighten', name: '星界點化', maxCd: 3, targetsWildDie: true,
          desc: '將 1 粒普通未冰凍骰轉為【✨萬能骰】（點選特定骰或再按隨機轉化）',
          use(ctx, targetDieUid = null) {
            const converted = ctx.convertToWild('player', 1, targetDieUid);
            ctx.playSfx('utility');
            return converted > 0
              ? '發動【星界點化】：已將 1 粒普通骰轉化為【✨ 萬能骰】並自動鎖定！'
              : '場上目前沒有可轉化的普通未冰凍骰子！';
          }
        }
      ]
    },
    alchemist: {
      id: 'alchemist', icon: '🧪', name: '貓草煉金喵', archetype: '減益異常爆發流', maxHp: 66, baseDiceCount: 5,
      passiveName: '劇毒催化',
      passiveDesc: '每場戰鬥開局隨機灼燒敵方 1 張手牌，並擅長中毒、吸血與沉默。',
      starterDeck: ['fire_strike', 'poison_dart', 'dark_curse', 'vampire_fang_card'],
      skills: [
        {
          id: 'acid_flask', name: '腐蝕藥瓶', maxCd: 2,
          desc: '造成 4 傷害＋點燃敵方 2 張手牌（灼燒）＋2 層中毒',
          use(ctx) {
            ctx.dealDamage('player', 'enemy', 4, '', ['fire']);
            ctx.applyBurnCards('enemy', 2);
            ctx.applyPoison('enemy', 2);
            ctx.playSfx('attack', false);
            return '發動【腐蝕藥瓶】：造成 4 傷、點燃 2 張手牌並附加 2 中毒！';
          }
        },
        {
          id: 'hex_seal', name: '煉金封鎖', maxCd: 3,
          desc: '施加 1 層沉默（封鎖敵牌）與 1 層冰凍（鎖骰）',
          use(ctx) {
            ctx.applySilence('enemy', 1);
            ctx.applyFreeze('enemy', 1);
            ctx.playSfx('freeze');
            return '發動【煉金封鎖】：封鎖敵方 1 張手牌並冰凍 1 粒骰子！';
          }
        }
      ]
    },
    rogue: {
      id: 'rogue', icon: '🗡️', name: '影爪潛行喵', archetype: '連擊偷竊流', maxHp: 62, baseDiceCount: 5,
      passiveName: '連擊',
      passiveDesc: '本回合每打出 1 張牌獲 1 層連擊；每累積滿 3 層，立即對敵造成 5 點無視護甲傷害。',
      starterDeck: ['wind_jab', 'fire_strike', 'dark_curse', 'pair_hit'],
      skills: [
        {
          id: 'sleight_steal', name: '巧手竊取', maxCd: 3,
          desc: '隨機複製敵人場上 1 張牌並即時免費發動一次',
          use(ctx) {
            return ctx.stealAndCastEnemyCard();
          }
        },
        {
          id: 'shadow_step', name: '影步', maxCd: 2,
          desc: '本回合 +1 次重擲並直接獲得 +2 連擊',
          use(ctx) {
            ctx.grantReroll(1);
            ctx.addRogueCombo(2);
            ctx.playSfx('utility');
            return '發動【影步】：重擲 +1 並直接獲得 +2 層連擊！';
          }
        }
      ]
    },
    bard: {
      id: 'bard', icon: '🎵', name: '呼嚕歌頌喵', archetype: '留存重擲＋順序和弦流', maxHp: 64, baseDiceCount: 5,
      passiveName: '餘音和弦',
      passiveDesc: '回合末每餘 1 次重擲獲 +4 甲且下回合全傷 +2；由左至右遞增出牌，第 3 張起傷害／甲 +3。',
      starterDeck: ['fortune_wheel', 'wind_jab', 'fire_strike', 'earth_wall'],
      skills: [
        {
          id: 'forte_resonance', name: '強音共鳴', maxCd: 3,
          desc: '令本回合下一張打出的牌發動 2 次效果',
          use(ctx) {
            ctx.grantEcho('player');
            ctx.playSfx('utility');
            return '發動【強音共鳴】：本回合下一張打出的卡牌將發動 2 次效果！';
          }
        },
        {
          id: 'pitch_tune', name: '定音', maxCd: 2,
          desc: '將場上 1 粒普通骰變成你目前數量最多嗰種元素',
          use(ctx) {
            const changed = ctx.tuneOneDieToMajority();
            ctx.playSfx('utility');
            return changed
              ? '發動【定音】：已將 1 粒普通骰轉為場上數量最多的元素！'
              : '場上所有普通骰均已調諧為同一元素！';
          }
        }
      ]
    },
    potion_alchemist: {
      id: 'potion_alchemist', icon: '⚗️', name: '貓薄荷藥師', archetype: '戰鬥即場調藥流', maxHp: 66, baseDiceCount: 5,
      passiveName: '元素煉成',
      passiveDesc: '貓草藥水欄上限增至 4 格；戰鬥中每累計出 4 張帶元素牌，有空位即免費合成 1 支隨機戰鬥貓草藥水。',
      starterDeck: ['poison_dart', 'ice_chip', 'fire_strike', 'light_grace'],
      skills: [
        {
          id: 'alchemy_catalyst', name: '催化劑', maxCd: 3,
          desc: '令敵人當前中毒層數翻倍，若未中毒則直接施加 3 層中毒',
          use(ctx) {
            if (ctx.getPoison('enemy') > 0) {
              ctx.doublePoison('enemy', 0);
              ctx.playSfx('utility');
              return '發動【催化劑】：敵方當前中毒層數已翻倍！';
            }
            ctx.applyPoison('enemy', 3);
            ctx.playSfx('utility');
            return '發動【催化劑】：敵人未中毒，直接施加 3 層中毒！';
          }
        },
        {
          id: 'emergency_extract', name: '緊急萃取', maxCd: 4, requiresFreePotionSlot: true,
          desc: '立即免費獲得 1 支隨機戰鬥貓草藥水（爆傷／回血／冰封／萬能）',
          use(ctx) {
            return ctx.grantRandomBattlePotion();
          }
        }
      ]
    },
    forgemaster: {
      id: 'forgemaster', icon: '🔮', name: '抓板鍛造喵', archetype: '4 骰＋自動魔導炮台流', maxHp: 68, baseDiceCount: 4,
      passiveName: '魔導核心',
      passiveDesc: '基礎骰改為 4 粒（疊加加骰貓咪寶物）；1 號槽化為【自動魔導槽】，免骰點亮於回合末免費觸發 1 次。',
      starterDeck: ['fire_strike', 'earth_wall', 'wind_jab', 'pair_hit'],
      skills: [
        {
          id: 'core_overload', name: '核心過載', maxCd: 3, requiresSlotOne: true,
          desc: '立即手動強制觸發 1 號魔導槽卡牌 1 次',
          use(ctx) {
            return ctx.triggerMagitechSlot('核心過載');
          }
        },
        {
          id: 'precision_calibrate', name: '精準校準', maxCd: 2,
          desc: '本回合 +1 次重擲並獲得 4 點護甲',
          use(ctx) {
            ctx.grantReroll(1);
            ctx.gainBlock('player', 4);
            ctx.playSfx('utility');
            return '發動【精準校準】：本回合 +1 次重擲並獲得 4 點護甲！';
          }
        }
      ]
    }
  };

  /* =========================================================
     4. EXPANDED CARD POOL (38 Cards · 4 Rarity Tiers)
     ========================================================= */
  const CARD_DB = {
    // --- COMMON (12 Basic Low-Threshold White Cards) ---
    fire_strike: {
      id: 'fire_strike', name: '火球術', rarity: 'common', theme: 'fire', tag: '烈焰',
      attackElements: ['fire'], overload: false, shopPrice: 24,
      condition: { type: 'needs', needs: { fire: 1 }, label: '1× 烈焰' },
      getDesc(up) { return `造成 ${up ? '<b class="up">7</b>' : '<b>4</b>'} 傷並灼燒目標 ${up ? '<b class="up">2</b>' : '<b>1</b>'} 張牌。`; },
      execute(ctx, up) { ctx.dealDamage(ctx.side, ctx.foe, up ? 7 : 4, '', ['fire']); ctx.applyBurnCards(ctx.foe, up ? 2 : 1); }
    },
    earth_wall: {
      id: 'earth_wall', name: '土牆術', rarity: 'common', theme: 'earth', tag: '護盾',
      attackElements: [], overload: false, shopPrice: 22,
      condition: { type: 'needs', needs: { earth: 1 }, label: '1× 大地' },
      getDesc(up) { return `獲得 ${up ? '<b class="up">7</b>' : '<b>4</b>'} 點能量護盾。`; },
      execute(ctx, up) { ctx.gainBlock(ctx.side, up ? 7 : 4); ctx.playSfx('shield'); }
    },
    wind_jab: {
      id: 'wind_jab', name: '輕風刺', rarity: 'common', theme: 'wind', tag: '疾風',
      attackElements: ['wind'], overload: false, shopPrice: 24,
      condition: { type: 'needs', needs: { wind: 1 }, label: '1× 風' },
      getDesc(up) { return `造成 ${up ? '<b class="up">5</b>' : '<b>3</b>'} 傷並獲得 ${up ? '<b class="up">4</b>' : '<b>2</b>'} 護盾。`; },
      execute(ctx, up) { ctx.dealDamage(ctx.side, ctx.foe, up ? 5 : 3, '', ['wind']); ctx.gainBlock(ctx.side, up ? 4 : 2); }
    },
    pair_hit: {
      id: 'pair_hit', name: '貓掌對擊', rarity: 'common', theme: 'neutral', tag: '物理',
      attackElements: ['earth'], overload: false, shopPrice: 25,
      condition: { type: 'pair', label: '一對 (2同)' },
      getDesc(up) { return `造成 ${up ? '<b class="up">10</b>' : '<b>6</b>'} 點物理傷害。`; },
      execute(ctx, up) { ctx.dealDamage(ctx.side, ctx.foe, up ? 10 : 6, '', ['earth']); }
    },
    ice_chip: {
      id: 'ice_chip', name: '寒冰碎片', rarity: 'common', theme: 'ice', tag: '冰凍',
      attackElements: ['ice'], overload: false, shopPrice: 26,
      condition: { type: 'needs', needs: { ice: 1 }, label: '1× 冰霜' },
      getDesc(up) { return `造成 ${up ? '<b class="up">7</b>' : '<b>4</b>'} 傷並冰凍敵方 <b>1</b> 粒骰子。`; },
      execute(ctx, up) { ctx.dealDamage(ctx.side, ctx.foe, up ? 7 : 4, '', ['ice']); ctx.applyFreeze(ctx.foe, 1); ctx.playSfx('freeze'); }
    },
    light_grace: {
      id: 'light_grace', name: '呼嚕祈禱', rarity: 'common', theme: 'light', tag: '回復',
      attackElements: [], overload: false, shopPrice: 26,
      condition: { type: 'needs', needs: { light: 1 }, label: '1× 聖光' },
      getDesc(up) { return `回復 ${up ? '<b class="up">5</b>' : '<b>3</b>'} 血並獲得 ${up ? '<b class="up">5</b>' : '<b>3</b>'} 護盾。`; },
      execute(ctx, up) { ctx.heal(ctx.side, up ? 5 : 3); ctx.gainBlock(ctx.side, up ? 5 : 3); ctx.playSfx('utility'); }
    },
    dark_curse: {
      id: 'dark_curse', name: '黑貓詛咒', rarity: 'common', theme: 'dark', tag: '沉默',
      attackElements: ['dark'], overload: false, shopPrice: 26,
      condition: { type: 'needs', needs: { dark: 1 }, label: '1× 暗影' },
      getDesc(up) { return `造成 ${up ? '<b class="up">6</b>' : '<b>4</b>'} 傷並沉默目標 <b>1</b> 張牌。`; },
      execute(ctx, up) { ctx.dealDamage(ctx.side, ctx.foe, up ? 6 : 4, '', ['dark']); ctx.applySilence(ctx.foe, 1); }
    },
    poison_dart: {
      id: 'poison_dart', name: '貓草毒針', rarity: 'common', theme: 'dark', tag: '劇毒',
      attackElements: ['dark'], overload: false, shopPrice: 26,
      condition: { type: 'needs', needs: { dark: 1 }, label: '1× 暗影' },
      getDesc(up) { return `造成 ${up ? '<b class="up">5</b>' : '<b>3</b>'} 傷並施加 ${up ? '<b class="up">4</b>' : '<b>2</b>'} 層中毒。`; },
      execute(ctx, up) { ctx.dealDamage(ctx.side, ctx.foe, up ? 5 : 3, '', ['dark']); ctx.applyPoison(ctx.foe, up ? 4 : 2); }
    },
    fire_spark: {
      id: 'fire_spark', name: '火花連爆', rarity: 'common', theme: 'fire', tag: '烈焰',
      attackElements: ['fire'], overload: false, shopPrice: 30,
      condition: { type: 'needs', needs: { fire: 2 }, label: '2× 烈焰' },
      getDesc(up) { return `造成 ${up ? '<b class="up">13</b>' : '<b>9</b>'} 傷並灼燒敵方 <b>2</b> 張牌。`; },
      execute(ctx, up) { ctx.dealDamage(ctx.side, ctx.foe, up ? 13 : 9, '', ['fire']); ctx.applyBurnCards(ctx.foe, 2); }
    },
    fortune_wheel: {
      id: 'fortune_wheel', name: '毛線轉輪', rarity: 'common', theme: 'wind', tag: '骰運',
      attackElements: [], overload: false, shopPrice: 28,
      condition: { type: 'needs', needs: { wind: 1 }, label: '1× 疾風' },
      getDesc(up) { return `本回合 <b>+${up ? '<b class="up">2</b>' : '1'}</b> 重擲，並獲 ${up ? '<b class="up">6</b>' : '<b>3</b>'} 護盾。`; },
      execute(ctx, up) { ctx.grantReroll(up ? 2 : 1); ctx.gainBlock(ctx.side, up ? 6 : 3); ctx.playSfx('utility'); }
    },
    thorn_shield: {
      id: 'thorn_shield', name: '荊棘護盾', rarity: 'common', theme: 'earth', tag: '護盾',
      attackElements: [], overload: false, shopPrice: 30,
      condition: { type: 'pair', label: '一對 (2同)' },
      getDesc(up) { return `獲得 ${up ? '<b class="up">10</b>' : '<b>6</b>'} 護盾與 ${up ? '<b class="up">5</b>' : '<b>3</b>'} 點反傷荊棘。`; },
      execute(ctx, up) { ctx.gainBlock(ctx.side, up ? 10 : 6); ctx.addThorns(ctx.side, up ? 5 : 3); ctx.playSfx('shield'); }
    },
    vampire_fang_card: {
      id: 'vampire_fang_card', name: '利爪突襲', rarity: 'common', theme: 'dark', tag: '吸血',
      attackElements: ['dark'], overload: false, shopPrice: 28,
      condition: { type: 'needs', needs: { dark: 1 }, label: '1× 暗影' },
      getDesc(up) { return `造成 ${up ? '<b class="up">6</b>' : '<b>4</b>'} 傷，回復所造成傷害的 ${up ? '<b class="up">100%</b>' : '<b>50%</b>'} 生命。`; },
      execute(ctx, up) {
        const res = ctx.dealDamage(ctx.side, ctx.foe, up ? 6 : 4, '', ['dark']);
        const healAmt = up ? res.dealt : Math.ceil(res.dealt * 0.5);
        if (healAmt > 0) ctx.heal(ctx.side, healAmt);
      }
    },

    // --- RARE (11 Intermediate Blue Cards) ---
    blaze_pair: {
      id: 'blaze_pair', name: '雙火煉獄', rarity: 'rare', theme: 'fire', tag: '灼燒',
      attackElements: ['fire'], overload: false, shopPrice: 38,
      condition: { type: 'needs', needs: { fire: 2 }, label: '2× 烈焰' },
      getDesc(up) { return `造成 ${up ? '<b class="up">16</b>' : '<b>12</b>'} 傷並點燃敵方 ${up ? '<b class="up">3</b>' : '<b>2</b>'} 張牌。`; },
      execute(ctx, up) { ctx.dealDamage(ctx.side, ctx.foe, up ? 16 : 12, '', ['fire']); ctx.applyBurnCards(ctx.foe, up ? 3 : 2); }
    },
    glacier_wall: {
      id: 'glacier_wall', name: '冰霜壁壘', rarity: 'rare', theme: 'ice', tag: '防禦',
      attackElements: [], overload: false, shopPrice: 38,
      condition: { type: 'needs', needs: { ice: 2 }, label: '2× 冰霜' },
      getDesc(up) { return `獲得 ${up ? '<b class="up">16</b>' : '<b>12</b>'} 護盾，冰凍目標 ${up ? '<b class="up">2</b>' : '<b>1</b>'} 粒骰子。`; },
      execute(ctx, up) { ctx.gainBlock(ctx.side, up ? 16 : 12); ctx.applyFreeze(ctx.foe, up ? 2 : 1); ctx.playSfx('freeze'); }
    },
    gale_combo: {
      id: 'gale_combo', name: '疾風三連斬', rarity: 'rare', theme: 'wind', tag: '連擊', multiHit: true,
      attackElements: ['wind'], overload: false, shopPrice: 40,
      condition: { type: 'needs', needs: { wind: 2 }, label: '2× 疾風' },
      getDesc(up) { return `連續斬擊 <b>3</b> 次，每次造成 ${up ? '<b class="up">6</b>' : '<b>4</b>'} 點疾風傷害！`; },
      execute(ctx, up) {
        const per = up ? 6 : 4;
        for (let i = 0; i < 3; i++) {
          if (ctx.getHp(ctx.foe) <= 0) break;
          ctx.dealDamage(ctx.side, ctx.foe, per, '', ['wind']);
        }
      }
    },
    shield_slam: {
      id: 'shield_slam', name: '盾牌猛擊', rarity: 'rare', theme: 'earth', tag: '盾傷',
      attackElements: ['earth'], overload: false, shopPrice: 40,
      condition: { type: 'needs', needs: { earth: 2 }, label: '2× 大地' },
      getDesc(up) { return `依自身當前護甲造成 ${up ? '<b class="up">140%</b>' : '<b>100%</b>'} 等量物理傷害！（保底 5 傷）`; },
      execute(ctx, up) {
        const blk = ctx.getBlock(ctx.side);
        const dmg = Math.max(5, Math.round(blk * (up ? 1.4 : 1.0)));
        ctx.dealDamage(ctx.side, ctx.foe, dmg, '', ['earth']);
      }
    },
    armor_breaker: {
      id: 'armor_breaker', name: '破甲重錘', rarity: 'rare', theme: 'earth', tag: '破甲',
      attackElements: ['earth'], overload: false, shopPrice: 40,
      condition: { type: 'pair', label: '一對 (2同)' },
      getDesc(up) { return `擊碎目標全部護甲，造成 ${up ? '<b class="up">12</b>' : '<b>8</b>'} 傷並附 <b>2</b> 回合易傷！`; },
      execute(ctx, up) { ctx.shatterBlock(ctx.foe); ctx.dealDamage(ctx.side, ctx.foe, up ? 12 : 8, '', ['earth']); ctx.applyVulnerable(ctx.foe, 2); }
    },
    divine_purify: {
      id: 'divine_purify', name: '神聖淨化', rarity: 'rare', theme: 'light', tag: '淨化',
      attackElements: [], overload: false, shopPrice: 38,
      condition: { type: 'needs', needs: { light: 2 }, label: '2× 聖光' },
      getDesc(up) { return `淨化自身負面狀態，回 ${up ? '<b class="up">11</b>' : '<b>7</b>'} 血並獲 ${up ? '<b class="up">9</b>' : '<b>6</b>'} 護盾。`; },
      execute(ctx, up) { ctx.cleanseSelf(ctx.side); ctx.heal(ctx.side, up ? 11 : 7); ctx.gainBlock(ctx.side, up ? 9 : 6); ctx.playSfx('utility'); }
    },
    dice_shift: {
      id: 'dice_shift', name: '元素變換', rarity: 'rare', theme: 'light', tag: '骰運',
      attackElements: ['light'], overload: false, shopPrice: 40,
      condition: { type: 'needs', needs: { light: 1, wind: 1 }, label: '聖光+疾風' },
      getDesc(up) { return `將 ${up ? '<b class="up">2</b>' : '<b>1</b>'} 粒未鎖骰轉為場上最多元素，並造成 ${up ? '<b class="up">10</b>' : '<b>6</b>'} 傷。`; },
      execute(ctx, up) { ctx.transmuteDice(ctx.side, 'count', up ? 2 : 1); ctx.dealDamage(ctx.side, ctx.foe, up ? 10 : 6, '', ['light']); }
    },
    greed_hand: {
      id: 'greed_hand', name: '貪婪之手', rarity: 'rare', theme: 'neutral', tag: '掠奪',
      attackElements: ['dark'], overload: false, shopPrice: 42,
      condition: { type: 'twopair', label: '兩對 (AA+BB)' },
      getDesc(up) { return `造成 ${up ? '<b class="up">12</b>' : '<b>8</b>'} 傷，並搶奪 ${up ? '<b class="up">+16</b>' : '<b>+10</b>'} 金幣！`; },
      execute(ctx, up) { ctx.dealDamage(ctx.side, ctx.foe, up ? 12 : 8, '', ['dark']); ctx.stealGold(ctx.side, up ? 16 : 10); }
    },
    vampire_claw: {
      id: 'vampire_claw', name: '嗜血利爪', rarity: 'rare', theme: 'dark', tag: '吸血',
      attackElements: ['dark', 'fire'], overload: false, shopPrice: 42,
      condition: { type: 'needs', needs: { dark: 1, fire: 1 }, label: '暗影+烈焰' },
      getDesc(up) { return `造成 ${up ? '<b class="up">14</b>' : '<b>10</b>'} 傷，回復所造成傷害的 ${up ? '<b class="up">100%</b>' : '<b>50%</b>'} 血！`; },
      execute(ctx, up) {
        const res = ctx.dealDamage(ctx.side, ctx.foe, up ? 14 : 10, '', ['dark', 'fire']);
        const healAmt = up ? res.dealt : Math.ceil(res.dealt * 0.5);
        if (healAmt > 0) ctx.heal(ctx.side, healAmt);
      }
    },
    venom_sting: {
      id: 'venom_sting', name: '劇毒穿刺', rarity: 'rare', theme: 'dark', tag: '劇毒',
      attackElements: ['dark'], overload: false, shopPrice: 38,
      condition: { type: 'needs', needs: { dark: 1, wind: 1 }, label: '暗影+疾風' },
      getDesc(up) { return `造成 ${up ? '<b class="up">11</b>' : '<b>8</b>'} 傷，施加 ${up ? '<b class="up">6</b>' : '<b>4</b>'} 中毒與 ${up ? '<b class="up">2</b>' : '<b>1</b>'} 虛弱。`; },
      execute(ctx, up) { ctx.dealDamage(ctx.side, ctx.foe, up ? 11 : 8, '', ['dark']); ctx.applyPoison(ctx.foe, up ? 6 : 4); ctx.applyWeak(ctx.foe, up ? 2 : 1); }
    },
    two_pair_barrage: {
      id: 'two_pair_barrage', name: '兩對齊射', rarity: 'rare', theme: 'fire', tag: '減益',
      attackElements: ['fire', 'dark'], overload: false, shopPrice: 42,
      condition: { type: 'twopair', label: '兩對 (AA+BB)' },
      getDesc(up) { return `造成 ${up ? '<b class="up">19</b>' : '<b>14</b>'} 傷，灼燒 <b>1</b> 張牌並沉默 <b>1</b> 張牌。`; },
      execute(ctx, up) { ctx.dealDamage(ctx.side, ctx.foe, up ? 19 : 14, '', ['fire', 'dark']); ctx.applyBurnCards(ctx.foe, 1); ctx.applySilence(ctx.foe, 1); }
    },

    // --- EPIC (9 Synergy & Detonation Purple Cards) ---
    venom_catalyst: {
      id: 'venom_catalyst', name: '毒霧催化', rarity: 'epic', theme: 'dark', tag: '催化',
      attackElements: [], overload: false, shopPrice: 50,
      condition: { type: 'needs', needs: { dark: 2 }, label: '2× 暗影' },
      getDesc(up) { return `令目標當前中毒層數 <b>翻倍</b>，並追加 ${up ? '<b class="up">5</b>' : '<b>3</b>'} 層中毒！`; },
      execute(ctx, up) { ctx.doublePoison(ctx.foe, up ? 5 : 3); ctx.playSfx('utility'); }
    },
    flame_detonate: {
      id: 'flame_detonate', name: '烈焰引爆', rarity: 'epic', theme: 'fire', tag: '減益',
      attackElements: ['fire'], overload: false, shopPrice: 52,
      condition: { type: 'needs', needs: { fire: 1, earth: 1 }, label: '烈焰+大地' },
      getDesc(up) { return `造成 ${up ? '<b class="up">12</b>' : '<b>8</b>'} 傷；目標每張著火牌額外追加 ${up ? '<b class="up">+10</b>' : '<b>+7</b>'} 傷！`; },
      execute(ctx, up) {
        const burns = ctx.getBurningCount(ctx.foe);
        const total = (up ? 12 : 8) + burns * (up ? 10 : 7);
        ctx.dealDamage(ctx.side, ctx.foe, total, '', ['fire']);
      }
    },
    shadow_execute: {
      id: 'shadow_execute', name: '暗影處決', rarity: 'epic', theme: 'dark', tag: '處決',
      attackElements: ['dark'], overload: false, shopPrice: 52,
      condition: { type: 'three', label: '三條 (3同)' },
      getDesc(up) { return `造成 ${up ? '<b class="up">20</b>' : '<b>14</b>'} 傷；目標生命低於 <b>40%</b> 時傷害翻倍！`; },
      execute(ctx, up) {
        const base = up ? 20 : 14;
        const hpRatio = ctx.getHpRatio(ctx.foe);
        const finalDmg = hpRatio < 0.4 ? base * 2 : base;
        if (hpRatio < 0.4) ctx.spawnFloat(ctx.foe, '致命處決 ×2!', '#B026FF', true);
        ctx.dealDamage(ctx.side, ctx.foe, finalDmg, '', ['dark']);
      }
    },
    blood_ritual: {
      id: 'blood_ritual', name: '血祭爆破', rarity: 'epic', theme: 'fire', tag: '血祭',
      attackElements: ['fire', 'dark'], overload: false, shopPrice: 50,
      condition: { type: 'needs', needs: { fire: 1, dark: 1 }, label: '烈焰+暗影' },
      getDesc(up) { return `自損 ${up ? '<b class="up">3</b>' : '<b>4</b>'} 血，造成巨額 ${up ? '<b class="up">32</b>' : '<b>24</b>'} 點爆發傷害！`; },
      execute(ctx, up) { ctx.selfDamage(ctx.side, up ? 3 : 4); ctx.dealDamage(ctx.side, ctx.foe, up ? 32 : 24, '', ['fire', 'dark']); }
    },
    element_transmute: {
      id: 'element_transmute', name: '元素煉成', rarity: 'epic', theme: 'light', tag: '煉成',
      attackElements: [], overload: false, shopPrice: 52,
      condition: { type: 'three', label: '三條 (3同)' },
      getDesc(up) { return `將場上全部次要同類未鎖骰<b>轉為主導元素</b>，並獲 ${up ? '<b class="up">15</b>' : '<b>10</b>'} 護盾！`; },
      execute(ctx, up) { ctx.transmuteDice(ctx.side, 'all_minority', 1); ctx.gainBlock(ctx.side, up ? 15 : 10); }
    },
    triple_crush: {
      id: 'triple_crush', name: '大地崩裂', rarity: 'epic', theme: 'earth', tag: '破甲',
      attackElements: ['earth'], overload: false, shopPrice: 50,
      condition: { type: 'needs', needs: { earth: 3 }, label: '3× 大地' },
      getDesc(up) { return `擊碎目標全部護甲，造成 ${up ? '<b class="up">29</b>' : '<b>22</b>'} 傷並獲 ${up ? '<b class="up">15</b>' : '<b>10</b>'} 護盾！`; },
      execute(ctx, up) { ctx.shatterBlock(ctx.foe); ctx.dealDamage(ctx.side, ctx.foe, up ? 29 : 22, '', ['earth']); ctx.gainBlock(ctx.side, up ? 15 : 10); }
    },
    gale_storm: {
      id: 'gale_storm', name: '翡翠風暴', rarity: 'epic', theme: 'wind', tag: '疾風',
      attackElements: ['wind'], overload: false, shopPrice: 48,
      condition: { type: 'needs', needs: { wind: 3 }, label: '3× 疾風' },
      getDesc(up) { return `造成 ${up ? '<b class="up">27</b>' : '<b>20</b>'} 傷，並獲得 <b>+${up ? '<b class="up">2</b>' : '1'}</b> 重擲！`; },
      execute(ctx, up) { ctx.dealDamage(ctx.side, ctx.foe, up ? 27 : 20, '', ['wind']); ctx.grantReroll(up ? 2 : 1); }
    },
    overload_thunder: {
      id: 'overload_thunder', name: '雷光過載斬', rarity: 'epic', theme: 'light', tag: '過載',
      attackElements: ['light', 'fire'], overload: true, shopPrice: 52,
      condition: { type: 'needs', needs: { light: 1, fire: 1 }, label: '聖光+烈焰' },
      getDesc(up) { return `造成 ${up ? '<b class="up">35</b>' : '<b>26</b>'} 點強力傷害並施加 <b>2</b> 回合易傷！`; },
      execute(ctx, up) { ctx.dealDamage(ctx.side, ctx.foe, up ? 35 : 26, '', ['light', 'fire']); ctx.applyVulnerable(ctx.foe, 2); }
    },
    four_diff_harmony: {
      id: 'four_diff_harmony', name: '四異交響曲', rarity: 'epic', theme: 'light', tag: '綜合',
      attackElements: ['light', 'wind'], overload: false, shopPrice: 50,
      condition: { type: 'fourdiff', label: '四異 (4不同)' },
      getDesc(up) { return `造成 ${up ? '<b class="up">28</b>' : '<b>20</b>'} 傷，獲 ${up ? '<b class="up">20</b>' : '<b>14</b>'} 護盾並回 ${up ? '<b class="up">10</b>' : '<b>6</b>'} 血！`; },
      execute(ctx, up) { ctx.dealDamage(ctx.side, ctx.foe, up ? 28 : 20, '', ['light', 'wind']); ctx.gainBlock(ctx.side, up ? 20 : 14); ctx.heal(ctx.side, up ? 10 : 6); }
    },

    // --- LEGENDARY (6 Finisher Gold Cards) ---
    arcane_echo: {
      id: 'arcane_echo', name: '奧術回響', rarity: 'legendary', theme: 'light', tag: '回響',
      attackElements: [], overload: false, grantsEcho: true, shopPrice: 68,
      condition: { type: 'fourdiff', label: '四異 (4不同)' },
      getDesc(up) { return `本回合打出的<b>下一張牌發動 2 次效果</b>，並獲 ${up ? '<b class="up">14</b>' : '<b>8</b>'} 護盾！`; },
      execute(ctx, up) { ctx.grantEcho(ctx.side); ctx.gainBlock(ctx.side, up ? 14 : 8); ctx.playSfx('utility'); }
    },
    elemental_resonance: {
      id: 'elemental_resonance', name: '元素共鳴', rarity: 'legendary', theme: 'wind', tag: '大招',
      attackElements: ['wind', 'light'], overload: false, shopPrice: 65,
      condition: { type: 'three', label: '三條 (3同)' },
      getDesc(up) { return `造成 ${up ? '<b class="up">14</b>' : '<b>10</b>'} 傷；本回合此前每出 1 張牌，傷害額外 ${up ? '<b class="up">+5</b>' : '<b>+3</b>'}！`; },
      execute(ctx, up) {
        const prev = ctx.getCardsPlayedBefore();
        const total = (up ? 14 : 10) + prev * (up ? 5 : 3);
        ctx.dealDamage(ctx.side, ctx.foe, total, '', ['wind', 'light']);
      }
    },
    blood_feast: {
      id: 'blood_feast', name: '鮮血盛宴', rarity: 'legendary', theme: 'dark', tag: '吸血',
      attackElements: ['dark'], overload: false, shopPrice: 68,
      condition: { type: 'fullhouse', label: '葫蘆 (3+2)' },
      getDesc(up) { return `造成 ${up ? '<b class="up">30</b>' : '<b>22</b>'} 傷，回復<b>造成傷害 100%</b> 生命並施加 <b>2</b> 虛弱！`; },
      execute(ctx, up) {
        const res = ctx.dealDamage(ctx.side, ctx.foe, up ? 30 : 22, '', ['dark']);
        if (res.dealt > 0) ctx.heal(ctx.side, res.dealt);
        ctx.applyWeak(ctx.foe, 2);
      }
    },
    full_house_nova: {
      id: 'full_house_nova', name: '絕對零度爆發', rarity: 'legendary', theme: 'ice', tag: '過載',
      attackElements: ['ice'], overload: true, shopPrice: 66,
      condition: { type: 'fullhouse', label: '葫蘆 (3+2)' },
      getDesc(up) { return `造成 ${up ? '<b class="up">42</b>' : '<b>32</b>'} 傷，冰凍 ${up ? '<b class="up">3</b>' : '<b>2</b>'} 骰並獲 ${up ? '<b class="up">25</b>' : '<b>18</b>'} 護盾！`; },
      execute(ctx, up) { ctx.dealDamage(ctx.side, ctx.foe, up ? 42 : 32, '', ['ice']); ctx.applyFreeze(ctx.foe, up ? 3 : 2); ctx.gainBlock(ctx.side, up ? 25 : 18); ctx.playSfx('freeze'); }
    },
    thunder_cataclysm: {
      id: 'thunder_cataclysm', name: '混沌天劫', rarity: 'legendary', theme: 'fire', tag: '過載',
      attackElements: ['fire', 'dark'], overload: true, shopPrice: 68,
      condition: { type: 'needs', needs: { fire: 3, dark: 1 }, label: '3×火+1×暗' },
      getDesc(up) { return `造成 ${up ? '<b class="up">46</b>' : '<b>34</b>'} 傷並灼燒敵方 <b>3</b> 張牌！`; },
      execute(ctx, up) { ctx.dealDamage(ctx.side, ctx.foe, up ? 46 : 34, '', ['fire', 'dark']); ctx.applyBurnCards(ctx.foe, 3); }
    },
    five_same_cataclysm: {
      id: 'five_same_cataclysm', name: '五貓同心奧義', rarity: 'legendary', theme: 'neutral', tag: '大招',
      attackElements: ['fire', 'ice', 'wind', 'earth', 'light', 'dark'], overload: true, shopPrice: 75,
      condition: { type: 'five', label: '五同 (5同大招)' },
      getDesc(up) { return `造成 ${up ? '<b class="up">72</b>' : '<b>55</b>'} 毀滅全屬傷，獲 ${up ? '<b class="up">35</b>' : '<b>25</b>'} 護盾並淨化自身！`; },
      execute(ctx, up) { ctx.cleanseSelf(ctx.side); ctx.dealDamage(ctx.side, ctx.foe, up ? 72 : 55, '', ['fire', 'ice', 'wind', 'earth', 'light', 'dark']); ctx.gainBlock(ctx.side, up ? 35 : 25); }
    },

    // --- EXPANSION: 12 NEW ADVANCED CARDS ---
    arcane_forge: {
      id: 'arcane_forge', name: '奧術鍛爐', rarity: 'rare', theme: 'fire', tag: '成長',
      attackElements: ['fire'], overload: false, shopPrice: 44,
      condition: { type: 'needs', needs: { fire: 1, earth: 1 }, label: '烈焰+大地' },
      getDesc(up, slot) {
        const bonus = (slot && slot.forgeBonus) ? slot.forgeBonus : 0;
        const base = up ? 13 : 9;
        const step = up ? 6 : 4;
        return `造成 ${up ? `<b class="up">${base + bonus}</b>` : `<b>${base + bonus}</b>`} 傷；本場戰鬥每打出 1 次，本卡傷害永久 +${up ? `<b class="up">${step}</b>` : `<b>${step}</b>`}！`;
      },
      execute(ctx, up) {
        const bonus = ctx.getForgeBonus();
        const dmg = (up ? 13 : 9) + bonus;
        ctx.dealDamage(ctx.side, ctx.foe, dmg, '', ['fire']);
        ctx.addForgeBonus(up ? 6 : 4);
      }
    },
    void_time_bomb: {
      id: 'void_time_bomb', name: '虛空定時彈', rarity: 'rare', theme: 'dark', tag: '定時',
      attackElements: ['dark'], overload: false, shopPrice: 46,
      condition: { type: 'needs', needs: { dark: 2 }, label: '2× 暗影' },
      getDesc(up) { return `造成 ${up ? '<b class="up">10</b>' : '<b>6</b>'} 傷並埋下虛空炸彈：<b>2 回合後</b>貫穿護甲引爆 ${up ? '<b class="up">42</b>' : '<b>30</b>'} 真實傷！`; },
      execute(ctx, up) {
        ctx.dealDamage(ctx.side, ctx.foe, up ? 10 : 6, '', ['dark']);
        ctx.plantTimeBomb(ctx.foe, 2, up ? 42 : 30);
      }
    },
    mirror_barrier: {
      id: 'mirror_barrier', name: '鏡像結界', rarity: 'rare', theme: 'light', tag: '反彈',
      attackElements: [], overload: false, shopPrice: 45,
      condition: { type: 'needs', needs: { light: 1, ice: 1 }, label: '聖光+冰霜' },
      getDesc(up) { return `獲 ${up ? '<b class="up">18</b>' : '<b>12</b>'} 護盾並張開 ${up ? '<b class="up">2</b>' : '<b>1</b>'} 回合鏡像：將敵人施加的負面狀態反彈給對方！`; },
      execute(ctx, up) {
        ctx.gainBlock(ctx.side, up ? 18 : 12);
        ctx.grantMirror(ctx.side, up ? 2 : 1);
        ctx.playSfx('shield');
      }
    },
    armor_to_gold: {
      id: 'armor_to_gold', name: '點甲成金', rarity: 'rare', theme: 'earth', tag: '貪婪',
      attackElements: ['earth'], overload: false, shopPrice: 44,
      condition: { type: 'needs', needs: { earth: 2 }, label: '2× 大地' },
      getDesc(up) { return `消耗最多 ${up ? '<b class="up">32</b>' : '<b>22</b>'} 點護甲轉化為等量（升級 <b>1.5×</b>）金幣（保底 +3），並造成 <b>${up ? '<b class="up">10</b>' : '6'}+消耗值</b> 傷！`; },
      execute(ctx, up) {
        const res = ctx.convertBlockToGold(ctx.side, up ? 32 : 22, up ? 1.5 : 1, 3);
        ctx.dealDamage(ctx.side, ctx.foe, (up ? 10 : 6) + res.consumed, '', ['earth']);
      }
    },
    thunder_pulse: {
      id: 'thunder_pulse', name: '脈衝閃電', rarity: 'rare', theme: 'wind', tag: '連鎖',
      attackElements: ['wind', 'light'], overload: false, shopPrice: 46,
      condition: { type: 'needs', needs: { wind: 1, light: 1 }, label: '疾風+聖光' },
      getDesc(up) { return `造成 ${up ? '<b class="up">17</b>' : '<b>12</b>'} 傷；若目標帶負面狀態，額外貫穿 ${up ? '<b class="up">10</b>' : '<b>6</b>'} 雷傷並 +1 重擲！`; },
      execute(ctx, up) {
        ctx.dealDamage(ctx.side, ctx.foe, up ? 17 : 12, '', ['wind', 'light']);
        if (ctx.hasAnyDebuff(ctx.foe)) {
          ctx.dealDamage(ctx.side, ctx.foe, up ? 10 : 6, 'pierce', ['light']);
          ctx.grantReroll(1);
        }
      }
    },
    adversity_purify: {
      id: 'adversity_purify', name: '逆境淨化', rarity: 'epic', theme: 'light', tag: '淨化',
      attackElements: ['light'], overload: false, shopPrice: 52,
      condition: { type: 'needs', needs: { light: 1, earth: 1 }, label: '聖光+大地' },
      getDesc(up) { return `淨化自身全部負面狀態，回 ${up ? '<b class="up">10</b>' : '<b>6</b>'} 血、打 ${up ? '<b class="up">12</b>' : '<b>8</b>'} 傷；每清 1 層額外 <b>+${up ? '<b class="up">3</b>' : '2'}血/+${up ? '<b class="up">5</b>' : '3'}傷</b>！`; },
      execute(ctx, up) {
        const cleared = ctx.purifyAndCount(ctx.side);
        const healAmt = (up ? 10 : 6) + cleared * (up ? 3 : 2);
        const dmgAmt = (up ? 12 : 8) + cleared * (up ? 5 : 3);
        ctx.heal(ctx.side, healAmt);
        ctx.dealDamage(ctx.side, ctx.foe, dmgAmt, '', ['light']);
      }
    },
    berserker_rage: {
      id: 'berserker_rage', name: '狂戰士之怒', rarity: 'epic', theme: 'fire', tag: '狂戰',
      attackElements: ['fire'], overload: false, shopPrice: 54,
      condition: { type: 'needs', needs: { fire: 2 }, label: '2× 烈焰' },
      getDesc(up, slot, previewCtx) {
        const miss = previewCtx ? previewCtx.missingHp : 0;
        const extra = Math.floor(miss * (up ? 0.7 : 0.5));
        const extraTxt = previewCtx ? `（當前 +${extra}）` : '';
        return `造成 ${up ? '<b class="up">16</b>' : '<b>12</b>'} ＋ <b>已損失生命 ${up ? '<b class="up">70%</b>' : '50%'}</b> 烈焰傷${extraTxt}！`;
      },
      execute(ctx, up) {
        const miss = ctx.getMissingHp(ctx.side);
        const total = (up ? 16 : 12) + Math.floor(miss * (up ? 0.7 : 0.5));
        ctx.dealDamage(ctx.side, ctx.foe, total, '', ['fire']);
      }
    },
    time_stop: {
      id: 'time_stop', name: '時間靜止', rarity: 'epic', theme: 'ice', tag: '控場',
      attackElements: ['ice'], overload: false, shopPrice: 56,
      condition: { type: 'needs', needs: { ice: 2, light: 1 }, label: '2×冰+1×光' },
      getDesc(up) { return `冰凍敵人 <b>${up ? '<b class="up">4</b>' : '3'}</b> 粒骰並獲 ${up ? '<b class="up">18</b>' : '<b>12</b>'} 護盾，但自己<b>下回合少 1 次重擲</b>！`; },
      execute(ctx, up) {
        ctx.applyFreeze(ctx.foe, up ? 4 : 3);
        ctx.gainBlock(ctx.side, up ? 18 : 12);
        ctx.adjustNextTurnRerolls(ctx.side, -1);
        ctx.playSfx('freeze');
      }
    },
    all_as_one: {
      id: 'all_as_one', name: '萬象歸一', rarity: 'epic', theme: 'light', tag: '變骰',
      attackElements: [], overload: false, shopPrice: 54,
      condition: { type: 'needs', needs: { light: 2 }, label: '2× 聖光' },
      getDesc(up) { return `將場上全部未冰凍的骰子<b>統一變成同一元素</b>，並獲 ${up ? '<b class="up">16</b>' : '<b>10</b>'} 護盾${up ? '＋回 <b class="up">6</b> 血' : ''}！`; },
      execute(ctx, up) {
        ctx.unifyAllDice(ctx.side);
        ctx.gainBlock(ctx.side, up ? 16 : 10);
        if (up) ctx.heal(ctx.side, 6);
        ctx.playSfx('utility');
      }
    },
    soul_harvest: {
      id: 'soul_harvest', name: '靈魂收割', rarity: 'epic', theme: 'dark', tag: '永生',
      attackElements: ['dark'], overload: false, shopPrice: 56,
      condition: { type: 'needs', needs: { dark: 2 }, label: '2× 暗影' },
      getDesc(up) { return `造成 ${up ? '<b class="up">21</b>' : '<b>15</b>'} 傷；若擊殺敵人，<b>永久 +${up ? '<b class="up">6</b>' : '4'} 最大生命</b>並回復等量生命！`; },
      execute(ctx, up) {
        const res = ctx.dealDamage(ctx.side, ctx.foe, up ? 21 : 15, '', ['dark']);
        if (res.killed && ctx.side === 'player') {
          ctx.gainMaxHp(ctx.side, up ? 6 : 4);
        }
      }
    },
    overload_resonance: {
      id: 'overload_resonance', name: '超載共鳴', rarity: 'legendary', theme: 'wind', tag: '過載',
      attackElements: ['wind', 'light'], overload: true, shopPrice: 72,
      condition: { type: 'fourdiff', label: '四異 (4不同)' },
      getDesc(up) { return `造成 ${up ? '<b class="up">24</b>' : '<b>16</b>'} 傷，並在本回合<b>強制點亮所有可用手牌</b>！`; },
      execute(ctx, up) {
        ctx.dealDamage(ctx.side, ctx.foe, up ? 24 : 16, '', ['wind', 'light']);
        ctx.forceAllLitTurn();
        ctx.playSfx('levelup');
      }
    },
    elemental_convergence: {
      id: 'elemental_convergence', name: '貓掌湮滅炮', rarity: 'legendary', theme: 'neutral', tag: '終焉',
      attackElements: ['fire', 'dark', 'wind'], overload: false, shopPrice: 70,
      condition: { type: 'three', label: '三條 (3同)' },
      getDesc(up) { return `造成 ${up ? '<b class="up">34</b>' : '<b>24</b>'} 全屬傷，並立刻<b>引爆目標身上所有定時彈與觸發 1 次中毒</b>！`; },
      execute(ctx, up) {
        ctx.dealDamage(ctx.side, ctx.foe, up ? 34 : 24, '', ['fire', 'dark', 'wind']);
        ctx.triggerAllBombsAndPoison(ctx.foe);
      }
    },

    // --- 3 WILD DIE CARDS ---
    astral_shift: {
      id: 'astral_shift', name: '星界轉化', rarity: 'rare', theme: 'neutral', tag: '萬能',
      attackElements: [], overload: false, shopPrice: 44,
      condition: { type: 'pair', label: '一對 (2同)' },
      getDesc(up) { return `隨機將 <b>1</b> 粒普通未冰凍骰變為【✨萬能骰】，並獲 ${up ? '<b class="up">8</b>' : '<b>4</b>'} 護甲！`; },
      execute(ctx, up) {
        ctx.convertToWild(ctx.side, 1, null);
        ctx.gainBlock(ctx.side, up ? 8 : 4);
      }
    },
    prism_prayer: {
      id: 'prism_prayer', name: '稜鏡祈願', rarity: 'epic', theme: 'light', tag: '萬能',
      attackElements: [], overload: false, shopPrice: 54,
      condition: { type: 'needs', needs: { light: 2 }, label: '2× 聖光' },
      getDesc(up) { return `將 <b>1</b> 粒普通未冰凍骰變為【✨萬能骰】，並獲得 <b>+${up ? '<b class="up">2</b>' : '1'}</b> 次重擲！`; },
      execute(ctx, up) {
        ctx.convertToWild(ctx.side, 1, null);
        ctx.grantReroll(up ? 2 : 1);
      }
    },
    myriad_stars: {
      id: 'myriad_stars', name: '萬象星輝', rarity: 'legendary', theme: 'neutral', tag: '萬能',
      attackElements: [], overload: false, shopPrice: 70,
      condition: { type: 'threediff', label: '三異 (3不同)' },
      getDesc(up) { return `將 <b>2</b> 粒普通未冰凍骰變為【✨萬能骰】，並造成 ${up ? '<b class="up">11</b>' : '<b>6</b>'} 傷！`; },
      execute(ctx, up) {
        ctx.convertToWild(ctx.side, 2, null);
        ctx.dealDamage(ctx.side, ctx.foe, up ? 11 : 6, '', []);
      }
    },

    // --- 3 DOMAIN / AURA CARDS (type: 'domain') ---
    inferno_domain: {
      id: 'inferno_domain', name: '烈焰領域', rarity: 'epic', theme: 'fire', tag: '領域', type: 'domain',
      attackElements: ['fire'], overload: false, shopPrice: 54,
      condition: { type: 'needs', needs: { fire: 2 }, label: '2× 烈焰' },
      getDesc(up) { return `<b>領域（整場）：</b>每回合末敵每張著火牌受 ${up ? '<b class="up">8</b>' : '<b>5</b>'} 貫穿傷。`; },
      execute(ctx) { ctx.activateDomain('inferno_domain'); ctx.playSfx('utility'); }
    },
    glacial_sanctuary: {
      id: 'glacial_sanctuary', name: '極寒結界', rarity: 'epic', theme: 'ice', tag: '領域', type: 'domain',
      attackElements: ['ice'], overload: false, shopPrice: 54,
      condition: { type: 'needs', needs: { ice: 2 }, label: '2× 冰霜' },
      getDesc(up) { return `<b>領域（整場）：</b>敵骰被凍時，獲 ${up ? '<b class="up">8</b>' : '<b>5</b>'} 甲並打 ${up ? '<b class="up">6</b>' : '<b>4</b>'} 傷。`; },
      execute(ctx) { ctx.activateDomain('glacial_sanctuary'); ctx.playSfx('freeze'); }
    },
    astral_domain: {
      id: 'astral_domain', name: '星界領域', rarity: 'legendary', theme: 'light', tag: '領域', type: 'domain',
      attackElements: [], overload: false, shopPrice: 70,
      condition: { type: 'needs', needs: { light: 2 }, label: '2× 聖光' },
      getDesc(up) { return `<b>領域（整場）：</b>回合初無萬能骰則 ${up ? '<b class="up">85%</b>' : '<b>50%</b>'} 轉 1 粒萬能。`; },
      execute(ctx) { ctx.activateDomain('astral_domain'); ctx.playSfx('victory'); }
    },

    // --- 3 DOUBLE-SIDED TRANSFORM CARDS (type: 'transform') ---
    frostfire_twins: {
      id: 'frostfire_twins', name: '冰火雙生', rarity: 'rare', theme: 'fire', tag: '雙面', type: 'transform',
      attackElements: ['fire', 'ice'], overload: false, shopPrice: 44,
      condition: { type: 'needs', needs: { fire: 1 }, label: '1× 烈焰' },
      front: {
        name: '冰火雙生·炎', theme: 'fire', tag: '正面', attackElements: ['fire'],
        condition: { type: 'needs', needs: { fire: 1 }, label: '1× 烈焰' },
        getDesc(up) { return `打 ${up ? '<b class="up">10</b>' : '<b>7</b>'} 火傷 ⇄ 背面<b>1冰：+${up ? 10 : 7}甲／凍骰</b>`; },
        execute(ctx, up) { ctx.dealDamage(ctx.side, ctx.foe, up ? 10 : 7, '', ['fire']); }
      },
      back: {
        name: '冰火雙生·冰', theme: 'ice', tag: '背面', attackElements: [],
        condition: { type: 'needs', needs: { ice: 1 }, label: '1× 冰霜' },
        getDesc(up) { return `獲 ${up ? '<b class="up">10</b>' : '<b>7</b>'} 甲，${up ? '<b class="up">75%</b>' : '<b>50%</b>'} 機率冰凍 1 骰`; },
        execute(ctx, up) { ctx.gainBlock(ctx.side, up ? 10 : 7); if (Math.random() < (up ? 0.75 : 0.5)) ctx.applyFreeze(ctx.foe, 1); ctx.playSfx('freeze'); }
      },
      getDesc(up, slot) {
        if (slot && slot.transformed !== undefined) return (slot.transformed ? this.back : this.front).getDesc(up);
        return `正 1火打${up ? '<b class="up">10</b>' : '7'} ⇄ 背 1冰加${up ? '<b class="up">10</b>' : '7'}甲${up ? '<b class="up">75%</b>' : '50%'}凍骰`;
      },
      execute(ctx, up) { this.front.execute(ctx, up); }
    },
    eclipse_cycle: {
      id: 'eclipse_cycle', name: '光暗輪轉', rarity: 'epic', theme: 'light', tag: '雙面', type: 'transform',
      attackElements: ['dark'], overload: false, shopPrice: 54,
      condition: { type: 'needs', needs: { light: 1 }, label: '1× 聖光' },
      front: {
        name: '光暗輪轉·光', theme: 'light', tag: '正面', attackElements: [],
        condition: { type: 'needs', needs: { light: 1 }, label: '1× 聖光' },
        getDesc(up) { return `回 ${up ? '<b class="up">8</b>' : '<b>5</b>'} 血清 <b>1</b> 負面 ⇄ <b>1暗：${up ? 14 : 10}傷+易傷</b>`; },
        execute(ctx, up) { ctx.heal(ctx.side, up ? 8 : 5); ctx.cleanseOneStack(ctx.side); ctx.playSfx('utility'); }
      },
      back: {
        name: '光暗輪轉·暗', theme: 'dark', tag: '背面', attackElements: ['dark'],
        condition: { type: 'needs', needs: { dark: 1 }, label: '1× 暗影' },
        getDesc(up) { return `打 ${up ? '<b class="up">14</b>' : '<b>10</b>'} 暗傷＋${up ? '<b class="up">2</b>' : '<b>1</b>'} 回合易傷`; },
        execute(ctx, up) { ctx.dealDamage(ctx.side, ctx.foe, up ? 14 : 10, '', ['dark']); ctx.applyVulnerable(ctx.foe, up ? 2 : 1); }
      },
      getDesc(up, slot) {
        if (slot && slot.transformed !== undefined) return (slot.transformed ? this.back : this.front).getDesc(up);
        return `正 1光回${up ? '<b class="up">8</b>' : '5'}清1負 ⇄ 背 1暗打${up ? '<b class="up">14</b>' : '10'}+易傷`;
      },
      execute(ctx, up) { this.front.execute(ctx, up); }
    },
    tempest_quake: {
      id: 'tempest_quake', name: '風地共鳴', rarity: 'rare', theme: 'wind', tag: '雙面', type: 'transform',
      attackElements: ['wind'], overload: false, shopPrice: 42,
      condition: { type: 'needs', needs: { wind: 1 }, label: '1× 疾風' },
      front: {
        name: '風地共鳴·風', theme: 'wind', tag: '正面', attackElements: ['wind'],
        condition: { type: 'needs', needs: { wind: 1 }, label: '1× 疾風' },
        getDesc(up) { return `打 ${up ? '<b class="up">8</b>' : '<b>5</b>'} 傷＋<b>1</b>重擲 ⇄ <b>1地：+${up ? 12 : 8}護甲</b>`; },
        execute(ctx, up) { ctx.dealDamage(ctx.side, ctx.foe, up ? 8 : 5, '', ['wind']); ctx.grantReroll(1); }
      },
      back: {
        name: '風地共鳴·地', theme: 'earth', tag: '背面', attackElements: [],
        condition: { type: 'needs', needs: { earth: 1 }, label: '1× 大地' },
        getDesc(up) { return `獲得 ${up ? '<b class="up">12</b>' : '<b>8</b>'} 點能量護甲`; },
        execute(ctx, up) { ctx.gainBlock(ctx.side, up ? 12 : 8); ctx.playSfx('shield'); }
      },
      getDesc(up, slot) {
        if (slot && slot.transformed !== undefined) return (slot.transformed ? this.back : this.front).getDesc(up);
        return `正 1風打${up ? '<b class="up">8</b>' : '5'}+1重擲 ⇄ 背 1地+${up ? '<b class="up">12</b>' : '8'}甲`;
      },
      execute(ctx, up) { this.front.execute(ctx, up); }
    },

    // --- 3 DISRUPTION / DICE-SWAP CARDS ---
    forced_seal: {
      id: 'forced_seal', name: '強制封印', rarity: 'rare', theme: 'dark', tag: '封印',
      attackElements: [], overload: false, shopPrice: 44,
      condition: { type: 'needs', needs: { dark: 2 }, label: '2× 暗影' },
      getDesc(up) { return `沉默敵人<b>傷害最高的 1 張牌</b>，持續 ${up ? '<b class="up">3</b>' : '<b>2</b>'} 回合！`; },
      execute(ctx, up) { ctx.silenceHighestDamageCard(ctx.foe, up ? 3 : 2); ctx.playSfx('utility'); }
    },
    fate_hijack: {
      id: 'fate_hijack', name: '命運劫持', rarity: 'legendary', theme: 'neutral', tag: '劫持',
      attackElements: [], overload: false, shopPrice: 70,
      condition: { type: 'threediff', label: '三異 (3不同)' },
      getDesc(up) { return `轉 <b>${up ? '<b class="up">2</b>' : '1'}</b> 粒骰為【✨萬能骰】，並令敵人下回合<b>無法重擲</b>！`; },
      execute(ctx, up) { ctx.convertToWild(ctx.side, up ? 2 : 1, null); ctx.lockEnemyNextRerolls(); }
    },
    element_reversal: {
      id: 'element_reversal', name: '元素逆轉', rarity: 'epic', theme: 'wind', tag: '逆轉',
      attackElements: [], overload: false, shopPrice: 52,
      condition: { type: 'pair', label: '一對 (2同)' },
      getDesc(up) { return `與敵留存骰面互換未鎖骰；第 1 回合改重擲全未鎖骰＋${up ? '<b class="up">10</b>' : '<b>6</b>'}甲。`; },
      execute(ctx, up) { ctx.swapDiceWithEnemy(up ? 10 : 6); }
    },

    // --- 2 CURSE CARDS (type: 'curse') ---
    void_shackles: {
      id: 'void_shackles', name: '虛空枷鎖', rarity: 'curse', theme: 'dark', tag: '詛咒', type: 'curse',
      attackElements: [], overload: false, shopPrice: 0,
      condition: { type: 'curse', label: '🚫 無法點亮' },
      getDesc() { return `<b>【詛咒】</b>無法打出且<b>不能放回卡包</b>，佔用 1 個卡槽；請於營地或商店淨化。`; },
      execute() {}
    },
    corrosive_whispers: {
      id: 'corrosive_whispers', name: '腐蝕低語', rarity: 'curse', theme: 'dark', tag: '詛咒', type: 'curse',
      attackElements: [], overload: false, shopPrice: 0,
      condition: { type: 'curse', label: '☠️ 無法打出' },
      getDesc() { return `<b>【詛咒】</b>無法打出且不可入包；每回合末<b>扣玩家 2 點生命</b>！`; },
      execute() {}
    },

    // --- 42 EXPANSION CARDS (6 PER ELEMENT + 6 NEUTRAL) ---
    // FIRE (+6)
    ember_bolt: {
      id: 'ember_bolt', name: '熾熱火花', rarity: 'common', theme: 'fire', tag: '烈焰',
      attackElements: ['fire'], overload: false, shopPrice: 24,
      condition: { type: 'needs', needs: { fire: 1 }, label: '1× 烈焰' },
      getDesc(up) { return `造成 ${up ? '<b class="up">8</b>' : '<b>5</b>'} 傷；若目標有著火牌額外 ${up ? '<b class="up">+5</b>' : '<b>+3</b>'} 傷！`; },
      execute(ctx, up) {
        const extra = ctx.getBurningCount(ctx.foe) > 0 ? (up ? 5 : 3) : 0;
        ctx.dealDamage(ctx.side, ctx.foe, (up ? 8 : 5) + extra, '', ['fire']);
      }
    },
    cinder_guard: {
      id: 'cinder_guard', name: '火盾護體', rarity: 'common', theme: 'fire', tag: '護盾',
      attackElements: [], overload: false, shopPrice: 24,
      condition: { type: 'needs', needs: { fire: 1 }, label: '1× 烈焰' },
      getDesc(up) { return `獲得 ${up ? '<b class="up">8</b>' : '<b>5</b>'} 護盾，並灼燒目標 ${up ? '<b class="up">2</b>' : '<b>1</b>'} 張牌。`; },
      execute(ctx, up) { ctx.gainBlock(ctx.side, up ? 8 : 5); ctx.applyBurnCards(ctx.foe, up ? 2 : 1); ctx.playSfx('shield'); }
    },
    flame_barrage: {
      id: 'flame_barrage', name: '連環火彈', rarity: 'rare', theme: 'fire', tag: '連擊', multiHit: true,
      attackElements: ['fire'], overload: false, shopPrice: 40,
      condition: { type: 'needs', needs: { fire: 2 }, label: '2× 烈焰' },
      getDesc(up) { return `連射 <b>3</b> 枚火彈各打 ${up ? '<b class="up">6</b>' : '<b>4</b>'} 傷，並灼燒 <b>1</b> 張牌！`; },
      execute(ctx, up) {
        for (let i = 0; i < 3; i++) {
          if (ctx.getHp(ctx.foe) <= 0) break;
          ctx.dealDamage(ctx.side, ctx.foe, up ? 6 : 4, '', ['fire']);
        }
        ctx.applyBurnCards(ctx.foe, 1);
      }
    },
    pyro_overdrive: {
      id: 'pyro_overdrive', name: '爆炎脈衝', rarity: 'rare', theme: 'fire', tag: '烈焰',
      attackElements: ['fire'], overload: false, shopPrice: 42,
      condition: { type: 'needs', needs: { fire: 1, wind: 1 }, label: '烈焰+疾風' },
      getDesc(up) { return `造成 ${up ? '<b class="up">18</b>' : '<b>13</b>'} 傷、灼燒 <b>2</b> 張牌並 <b>+1</b> 重擲！`; },
      execute(ctx, up) { ctx.dealDamage(ctx.side, ctx.foe, up ? 18 : 13, '', ['fire']); ctx.applyBurnCards(ctx.foe, 2); ctx.grantReroll(1); }
    },
    phoenix_flare: {
      id: 'phoenix_flare', name: '涅槃炎柱', rarity: 'epic', theme: 'fire', tag: '灼燒',
      attackElements: ['fire'], overload: false, shopPrice: 52,
      condition: { type: 'needs', needs: { fire: 2 }, label: '2× 烈焰' },
      getDesc(up) { return `打 ${up ? '<b class="up">25</b>' : '<b>18</b>'} 傷、灼燒 <b>3</b> 張牌並回 ${up ? '<b class="up">8</b>' : '<b>5</b>'} 生命！`; },
      execute(ctx, up) { ctx.dealDamage(ctx.side, ctx.foe, up ? 25 : 18, '', ['fire']); ctx.applyBurnCards(ctx.foe, 3); ctx.heal(ctx.side, up ? 8 : 5); }
    },
    solar_supernova: {
      id: 'solar_supernova', name: '太陽超新星', rarity: 'legendary', theme: 'fire', tag: '過載',
      attackElements: ['fire'], overload: true, shopPrice: 68,
      condition: { type: 'needs', needs: { fire: 3 }, label: '3× 烈焰' },
      getDesc(up) { return `造成 ${up ? '<b class="up">52</b>' : '<b>38</b>'} 傷、灼燒 <b>4</b> 張牌並獲 ${up ? '<b class="up">22</b>' : '<b>16</b>'} 護盾！`; },
      execute(ctx, up) { ctx.dealDamage(ctx.side, ctx.foe, up ? 52 : 38, '', ['fire']); ctx.applyBurnCards(ctx.foe, 4); ctx.gainBlock(ctx.side, up ? 22 : 16); }
    },

    // ICE (+6)
    frost_shield: {
      id: 'frost_shield', name: '凝霜小盾', rarity: 'common', theme: 'ice', tag: '防禦',
      attackElements: [], overload: false, shopPrice: 24,
      condition: { type: 'needs', needs: { ice: 1 }, label: '1× 冰霜' },
      getDesc(up) { return `獲得 ${up ? '<b class="up">9</b>' : '<b>6</b>'} 護盾並冰凍目標 <b>1</b> 粒骰。`; },
      execute(ctx, up) { ctx.gainBlock(ctx.side, up ? 9 : 6); ctx.applyFreeze(ctx.foe, 1); ctx.playSfx('freeze'); }
    },
    icicle_lance: {
      id: 'icicle_lance', name: '冰錐穿刺', rarity: 'common', theme: 'ice', tag: '連擊', multiHit: true,
      attackElements: ['ice'], overload: false, shopPrice: 25,
      condition: { type: 'needs', needs: { ice: 1 }, label: '1× 冰霜' },
      getDesc(up) { return `連刺 <b>2</b> 次，每次造成 ${up ? '<b class="up">5</b>' : '<b>3</b>'} 點冰霜傷害！`; },
      execute(ctx, up) {
        for (let i = 0; i < 2; i++) {
          if (ctx.getHp(ctx.foe) <= 0) break;
          ctx.dealDamage(ctx.side, ctx.foe, up ? 5 : 3, '', ['ice']);
        }
      }
    },
    permafrost_spikes: {
      id: 'permafrost_spikes', name: '永凍尖刺', rarity: 'rare', theme: 'ice', tag: '防禦',
      attackElements: [], overload: false, shopPrice: 40,
      condition: { type: 'needs', needs: { ice: 2 }, label: '2× 冰霜' },
      getDesc(up) { return `獲 ${up ? '<b class="up">14</b>' : '<b>10</b>'} 甲、冰凍 <b>1</b> 骰並得 ${up ? '<b class="up">8</b>' : '<b>5</b>'} 荊棘！`; },
      execute(ctx, up) { ctx.gainBlock(ctx.side, up ? 14 : 10); ctx.applyFreeze(ctx.foe, 1); ctx.addThorns(ctx.side, up ? 8 : 5); ctx.playSfx('freeze'); }
    },
    hail_tempest: {
      id: 'hail_tempest', name: '冰雹風暴', rarity: 'rare', theme: 'ice', tag: '連擊', multiHit: true,
      attackElements: ['ice', 'wind'], overload: false, shopPrice: 42,
      condition: { type: 'needs', needs: { ice: 1, wind: 1 }, label: '冰霜+疾風' },
      getDesc(up) { return `砸落 <b>3</b> 次各打 ${up ? '<b class="up">6</b>' : '<b>4</b>'} 傷，並凍 ${up ? '<b class="up">2</b>' : '<b>1</b>'} 骰！`; },
      execute(ctx, up) {
        for (let i = 0; i < 3; i++) {
          if (ctx.getHp(ctx.foe) <= 0) break;
          ctx.dealDamage(ctx.side, ctx.foe, up ? 6 : 4, '', ['ice', 'wind']);
        }
        ctx.applyFreeze(ctx.foe, up ? 2 : 1);
      }
    },
    cryo_shatter: {
      id: 'cryo_shatter', name: '碎冰強擊', rarity: 'epic', theme: 'ice', tag: '破甲',
      attackElements: ['ice'], overload: false, shopPrice: 52,
      condition: { type: 'needs', needs: { ice: 2 }, label: '2× 冰霜' },
      getDesc(up) { return `碎甲打 ${up ? '<b class="up">25</b>' : '<b>18</b>'} 傷，附加自身護甲 <b>40%</b> 傷！`; },
      execute(ctx, up) {
        ctx.shatterBlock(ctx.foe);
        const bonus = Math.floor(ctx.getBlock(ctx.side) * 0.4);
        ctx.dealDamage(ctx.side, ctx.foe, (up ? 25 : 18) + bonus, '', ['ice']);
      }
    },
    aurora_zero: {
      id: 'aurora_zero', name: '極光絕零', rarity: 'legendary', theme: 'ice', tag: '控場',
      attackElements: ['ice'], overload: false, shopPrice: 68,
      condition: { type: 'needs', needs: { ice: 3 }, label: '3× 冰霜' },
      getDesc(up) { return `凍 ${up ? '<b class="up">4</b>' : '<b>3</b>'} 骰、打 ${up ? '<b class="up">36</b>' : '<b>26</b>'} 傷並獲 ${up ? '<b class="up">32</b>' : '<b>24</b>'} 護甲！`; },
      execute(ctx, up) { ctx.applyFreeze(ctx.foe, up ? 4 : 3); ctx.dealDamage(ctx.side, ctx.foe, up ? 36 : 26, '', ['ice']); ctx.gainBlock(ctx.side, up ? 32 : 24); }
    },

    // WIND (+6)
    breeze_step: {
      id: 'breeze_step', name: '微風輕躍', rarity: 'common', theme: 'wind', tag: '骰運',
      attackElements: ['wind'], overload: false, shopPrice: 25,
      condition: { type: 'needs', needs: { wind: 1 }, label: '1× 疾風' },
      getDesc(up) { return `打 ${up ? '<b class="up">5</b>' : '<b>3</b>'} 傷、獲 ${up ? '<b class="up">7</b>' : '<b>4</b>'} 甲並 <b>+1</b> 重擲！`; },
      execute(ctx, up) { ctx.dealDamage(ctx.side, ctx.foe, up ? 5 : 3, '', ['wind']); ctx.gainBlock(ctx.side, up ? 7 : 4); ctx.grantReroll(1); }
    },
    zephyr_twin: {
      id: 'zephyr_twin', name: '雙風連擊', rarity: 'common', theme: 'wind', tag: '連擊', multiHit: true,
      attackElements: ['wind'], overload: false, shopPrice: 26,
      condition: { type: 'needs', needs: { wind: 1 }, label: '1× 疾風' },
      getDesc(up) { return `連斬 <b>2</b> 次各打 ${up ? '<b class="up">4</b>' : '<b>3</b>'} 傷，共獲 ${up ? '<b class="up">8</b>' : '<b>4</b>'} 護盾！`; },
      execute(ctx, up) {
        for (let i = 0; i < 2; i++) {
          if (ctx.getHp(ctx.foe) <= 0) break;
          ctx.dealDamage(ctx.side, ctx.foe, up ? 4 : 3, '', ['wind']);
        }
        ctx.gainBlock(ctx.side, up ? 8 : 4);
      }
    },
    cyclone_shift: {
      id: 'cyclone_shift', name: '氣流轉向', rarity: 'rare', theme: 'wind', tag: '骰運',
      attackElements: ['wind'], overload: false, shopPrice: 40,
      condition: { type: 'needs', needs: { wind: 2 }, label: '2× 疾風' },
      getDesc(up) { return `打 ${up ? '<b class="up">15</b>' : '<b>11</b>'} 傷、轉 ${up ? '<b class="up">2</b>' : '<b>1</b>'} 骰為主元素並 <b>+1</b> 重擲！`; },
      execute(ctx, up) { ctx.dealDamage(ctx.side, ctx.foe, up ? 15 : 11, '', ['wind']); ctx.transmuteDice(ctx.side, 'count', up ? 2 : 1); ctx.grantReroll(1); }
    },
    tempest_slash: {
      id: 'tempest_slash', name: '裂空五連閃', rarity: 'rare', theme: 'wind', tag: '連擊', multiHit: true,
      attackElements: ['wind', 'earth'], overload: false, shopPrice: 44,
      condition: { type: 'needs', needs: { wind: 1, earth: 1 }, label: '疾風+大地' },
      getDesc(up) { return `高速連斬 <b>5</b> 次，每次造成 ${up ? '<b class="up">4</b>' : '<b>3</b>'} 傷！`; },
      execute(ctx, up) {
        for (let i = 0; i < 5; i++) {
          if (ctx.getHp(ctx.foe) <= 0) break;
          ctx.dealDamage(ctx.side, ctx.foe, up ? 4 : 3, '', ['wind', 'earth']);
        }
      }
    },
    sky_typhoon: {
      id: 'sky_typhoon', name: '蒼穹颶風', rarity: 'epic', theme: 'wind', tag: '連鎖',
      attackElements: ['wind'], overload: false, shopPrice: 52,
      condition: { type: 'needs', needs: { wind: 2 }, label: '2× 疾風' },
      getDesc(up) { return `打 ${up ? '<b class="up">25</b>' : '<b>18</b>'} 傷；本回每出過 1 張牌再 ${up ? '<b class="up">+6</b>' : '<b>+4</b>'} 傷！`; },
      execute(ctx, up) {
        const total = (up ? 25 : 18) + ctx.getCardsPlayedBefore() * (up ? 6 : 4);
        ctx.dealDamage(ctx.side, ctx.foe, total, '', ['wind']);
      }
    },
    astral_zephyr: {
      id: 'astral_zephyr', name: '星風萬象', rarity: 'legendary', theme: 'wind', tag: '回響',
      attackElements: ['wind'], overload: false, grantsEcho: true, shopPrice: 70,
      condition: { type: 'needs', needs: { wind: 3 }, label: '3× 疾風' },
      getDesc(up) { return `打 ${up ? '<b class="up">35</b>' : '<b>26</b>'} 傷、+${up ? '<b class="up">25</b>' : '18'}甲、+2重擲且下張發動 <b>2</b> 次！`; },
      execute(ctx, up) { ctx.dealDamage(ctx.side, ctx.foe, up ? 35 : 26, '', ['wind']); ctx.gainBlock(ctx.side, up ? 25 : 18); ctx.grantReroll(2); ctx.grantEcho(ctx.side); }
    },

    // EARTH (+6)
    stone_toss: {
      id: 'stone_toss', name: '投石衝擊', rarity: 'common', theme: 'earth', tag: '物理',
      attackElements: ['earth'], overload: false, shopPrice: 23,
      condition: { type: 'needs', needs: { earth: 1 }, label: '1× 大地' },
      getDesc(up) { return `造成 ${up ? '<b class="up">8</b>' : '<b>5</b>'} 傷並獲得 ${up ? '<b class="up">5</b>' : '<b>3</b>'} 護甲。`; },
      execute(ctx, up) { ctx.dealDamage(ctx.side, ctx.foe, up ? 8 : 5, '', ['earth']); ctx.gainBlock(ctx.side, up ? 5 : 3); }
    },
    iron_bastion: {
      id: 'iron_bastion', name: '鐵岩守備', rarity: 'common', theme: 'earth', tag: '護盾',
      attackElements: [], overload: false, shopPrice: 24,
      condition: { type: 'needs', needs: { earth: 1 }, label: '1× 大地' },
      getDesc(up) { return `獲得 ${up ? '<b class="up">8</b>' : '<b>5</b>'} 護甲與 ${up ? '<b class="up">5</b>' : '<b>3</b>'} 點反傷荊棘！`; },
      execute(ctx, up) { ctx.gainBlock(ctx.side, up ? 8 : 5); ctx.addThorns(ctx.side, up ? 5 : 3); ctx.playSfx('shield'); }
    },
    quake_stomp: {
      id: 'quake_stomp', name: '震地踐踏', rarity: 'rare', theme: 'earth', tag: '破甲',
      attackElements: ['earth'], overload: false, shopPrice: 40,
      condition: { type: 'needs', needs: { earth: 2 }, label: '2× 大地' },
      getDesc(up) { return `擊碎敵甲，打 ${up ? '<b class="up">18</b>' : '<b>13</b>'} 傷並獲 ${up ? '<b class="up">12</b>' : '<b>8</b>'} 護甲！`; },
      execute(ctx, up) { ctx.shatterBlock(ctx.foe); ctx.dealDamage(ctx.side, ctx.foe, up ? 18 : 13, '', ['earth']); ctx.gainBlock(ctx.side, up ? 12 : 8); }
    },
    magma_carapace: {
      id: 'magma_carapace', name: '熔岩甲殼', rarity: 'rare', theme: 'earth', tag: '防禦',
      attackElements: ['earth', 'fire'], overload: false, shopPrice: 42,
      condition: { type: 'needs', needs: { earth: 1, fire: 1 }, label: '大地+烈焰' },
      getDesc(up) { return `獲 ${up ? '<b class="up">18</b>' : '<b>13</b>'} 甲、打 ${up ? '<b class="up">13</b>' : '<b>9</b>'} 傷並灼燒 ${up ? '<b class="up">2</b>' : '<b>1</b>'} 牌！`; },
      execute(ctx, up) { ctx.gainBlock(ctx.side, up ? 18 : 13); ctx.dealDamage(ctx.side, ctx.foe, up ? 13 : 9, '', ['earth', 'fire']); ctx.applyBurnCards(ctx.foe, up ? 2 : 1); }
    },
    titan_aegis: {
      id: 'titan_aegis', name: '泰坦神盾', rarity: 'epic', theme: 'earth', tag: '護盾',
      attackElements: [], overload: false, shopPrice: 52,
      condition: { type: 'needs', needs: { earth: 3 }, label: '3× 大地' },
      getDesc(up) { return `獲 ${up ? '<b class="up">35</b>' : '<b>26</b>'} 護甲、${up ? '<b class="up">12</b>' : '<b>8</b>'} 荊棘並施加 <b>2</b> 虛弱！`; },
      execute(ctx, up) { ctx.gainBlock(ctx.side, up ? 35 : 26); ctx.addThorns(ctx.side, up ? 12 : 8); ctx.applyWeak(ctx.foe, 2); ctx.playSfx('shield'); }
    },
    cataclysm_quake: {
      id: 'cataclysm_quake', name: '裂地天崩', rarity: 'legendary', theme: 'earth', tag: '過載',
      attackElements: ['earth'], overload: true, shopPrice: 68,
      condition: { type: 'needs', needs: { earth: 3 }, label: '3× 大地' },
      getDesc(up) { return `碎甲打 ${up ? '<b class="up">30 + 1.2×護甲</b>' : '<b>20 + 自身護甲</b>'} 毀滅傷！`; },
      execute(ctx, up) {
        ctx.shatterBlock(ctx.foe);
        const blk = ctx.getBlock(ctx.side);
        const dmg = (up ? 30 : 20) + (up ? Math.round(blk * 1.2) : blk);
        ctx.dealDamage(ctx.side, ctx.foe, dmg, '', ['earth']);
      }
    },

    // LIGHT (+6)
    dawn_spark: {
      id: 'dawn_spark', name: '黎明微光', rarity: 'common', theme: 'light', tag: '回復',
      attackElements: ['light'], overload: false, shopPrice: 24,
      condition: { type: 'needs', needs: { light: 1 }, label: '1× 聖光' },
      getDesc(up) { return `造成 ${up ? '<b class="up">7</b>' : '<b>4</b>'} 光傷並回復 ${up ? '<b class="up">5</b>' : '<b>3</b>'} 生命！`; },
      execute(ctx, up) { ctx.dealDamage(ctx.side, ctx.foe, up ? 7 : 4, '', ['light']); ctx.heal(ctx.side, up ? 5 : 3); }
    },
    holy_barrier: {
      id: 'holy_barrier', name: '聖潔結界', rarity: 'common', theme: 'light', tag: '淨化',
      attackElements: [], overload: false, shopPrice: 25,
      condition: { type: 'needs', needs: { light: 1 }, label: '1× 聖光' },
      getDesc(up) { return `獲得 ${up ? '<b class="up">8</b>' : '<b>5</b>'} 護盾，並清除自身 <b>1</b> 層負面！`; },
      execute(ctx, up) { ctx.gainBlock(ctx.side, up ? 8 : 5); ctx.cleanseOneStack(ctx.side); ctx.playSfx('shield'); }
    },
    radiant_judgement: {
      id: 'radiant_judgement', name: '聖光審判', rarity: 'rare', theme: 'light', tag: '綜合',
      attackElements: ['light'], overload: false, shopPrice: 40,
      condition: { type: 'needs', needs: { light: 2 }, label: '2× 聖光' },
      getDesc(up) { return `打 ${up ? '<b class="up">19</b>' : '<b>14</b>'} 傷、施 ${up ? '<b class="up">3</b>' : '<b>2</b>'} 易傷並回 ${up ? '<b class="up">8</b>' : '<b>5</b>'} 血！`; },
      execute(ctx, up) { ctx.dealDamage(ctx.side, ctx.foe, up ? 19 : 14, '', ['light']); ctx.applyVulnerable(ctx.foe, up ? 3 : 2); ctx.heal(ctx.side, up ? 8 : 5); }
    },
    luminous_prism: {
      id: 'luminous_prism', name: '光曜稜彩', rarity: 'rare', theme: 'light', tag: '萬能',
      attackElements: [], overload: false, shopPrice: 44,
      condition: { type: 'needs', needs: { light: 1, ice: 1 }, label: '聖光+冰霜' },
      getDesc(up) { return `獲 ${up ? '<b class="up">16</b>' : '<b>12</b>'} 甲、凍 <b>1</b> 骰並轉 <b>1</b> 粒【✨萬能骰】！`; },
      execute(ctx, up) { ctx.gainBlock(ctx.side, up ? 16 : 12); ctx.applyFreeze(ctx.foe, 1); ctx.convertToWild(ctx.side, 1, null); }
    },
    sanctuary_hymn: {
      id: 'sanctuary_hymn', name: '聖域讚歌', rarity: 'epic', theme: 'light', tag: '回響',
      attackElements: [], overload: false, grantsEcho: true, shopPrice: 54,
      condition: { type: 'needs', needs: { light: 2 }, label: '2× 聖光' },
      getDesc(up) { return `淨化自身、回 ${up ? '<b class="up">16</b>' : '<b>12</b>'} 血獲 ${up ? '<b class="up">18</b>' : '<b>14</b>'} 甲，下張牌 <b>×2</b>！`; },
      execute(ctx, up) { ctx.cleanseSelf(ctx.side); ctx.heal(ctx.side, up ? 16 : 12); ctx.gainBlock(ctx.side, up ? 18 : 14); ctx.grantEcho(ctx.side); }
    },
    seraph_decree: {
      id: 'seraph_decree', name: '熾天使聖諭', rarity: 'legendary', theme: 'light', tag: '萬能',
      attackElements: ['light'], overload: false, shopPrice: 70,
      condition: { type: 'needs', needs: { light: 3 }, label: '3× 聖光' },
      getDesc(up) { return `打 ${up ? '<b class="up">38</b>' : '<b>28</b>'} 傷、淨化回 ${up ? '<b class="up">20</b>' : '<b>14</b>'} 血＋轉 ${up ? '<b class="up">2</b>' : '<b>1</b>'} 萬能骰！`; },
      execute(ctx, up) { ctx.dealDamage(ctx.side, ctx.foe, up ? 38 : 28, '', ['light']); ctx.cleanseSelf(ctx.side); ctx.heal(ctx.side, up ? 20 : 14); ctx.convertToWild(ctx.side, up ? 2 : 1, null); }
    },

    // DARK (+6)
    shadow_needle: {
      id: 'shadow_needle', name: '暗影細針', rarity: 'common', theme: 'dark', tag: '暗傷',
      attackElements: ['dark'], overload: false, shopPrice: 25,
      condition: { type: 'needs', needs: { dark: 1 }, label: '1× 暗影' },
      getDesc(up) { return `造成 ${up ? '<b class="up">7</b>' : '<b>4</b>'} 點貫穿傷並施 <b>1</b> 回合虛弱。`; },
      execute(ctx, up) { ctx.dealDamage(ctx.side, ctx.foe, up ? 7 : 4, 'pierce', ['dark']); ctx.applyWeak(ctx.foe, 1); }
    },
    blight_sip: {
      id: 'blight_sip', name: '凋零汲取', rarity: 'common', theme: 'dark', tag: '劇毒',
      attackElements: [], overload: false, shopPrice: 25,
      condition: { type: 'needs', needs: { dark: 1 }, label: '1× 暗影' },
      getDesc(up) { return `施加 ${up ? '<b class="up">5</b>' : '<b>3</b>'} 層中毒並回復 ${up ? '<b class="up">5</b>' : '<b>3</b>'} 生命。`; },
      execute(ctx, up) { ctx.applyPoison(ctx.foe, up ? 5 : 3); ctx.heal(ctx.side, up ? 5 : 3); ctx.playSfx('utility'); }
    },
    venom_explosion: {
      id: 'venom_explosion', name: '毒爆術', rarity: 'rare', theme: 'dark', tag: '催化',
      attackElements: ['dark'], overload: false, shopPrice: 42,
      condition: { type: 'needs', needs: { dark: 2 }, label: '2× 暗影' },
      getDesc(up) { return `打 ${up ? '<b class="up">16</b>' : '<b>11</b>'} 傷、施 ${up ? '<b class="up">6</b>' : '<b>4</b>'} 毒並<b>立即觸發中毒</b>！`; },
      execute(ctx, up) { ctx.dealDamage(ctx.side, ctx.foe, up ? 16 : 11, '', ['dark']); ctx.applyPoison(ctx.foe, up ? 6 : 4); ctx.triggerAllBombsAndPoison(ctx.foe); }
    },
    abyss_shackle: {
      id: 'abyss_shackle', name: '深淵鎖鏈', rarity: 'rare', theme: 'dark', tag: '控場',
      attackElements: ['dark', 'ice'], overload: false, shopPrice: 44,
      condition: { type: 'needs', needs: { dark: 1, ice: 1 }, label: '暗影+冰霜' },
      getDesc(up) { return `打 ${up ? '<b class="up">14</b>' : '<b>10</b>'} 傷、沉默 <b>1</b> 牌、凍 <b>1</b> 骰＋${up ? '<b class="up">3</b>' : '2'} 虛弱！`; },
      execute(ctx, up) { ctx.dealDamage(ctx.side, ctx.foe, up ? 14 : 10, '', ['dark', 'ice']); ctx.applySilence(ctx.foe, 1); ctx.applyFreeze(ctx.foe, 1); ctx.applyWeak(ctx.foe, up ? 3 : 2); }
    },
    nightmare_scythe: {
      id: 'nightmare_scythe', name: '夢魘魔鐮', rarity: 'epic', theme: 'dark', tag: '吸血',
      attackElements: ['dark'], overload: false, shopPrice: 54,
      condition: { type: 'needs', needs: { dark: 2 }, label: '2× 暗影' },
      getDesc(up) { return `打 ${up ? '<b class="up">28</b>' : '<b>20</b>'} 傷；敵低於 50% 血再 ${up ? '<b class="up">+14</b>' : '<b>+10</b>'} 傷＋回 8 血！`; },
      execute(ctx, up) {
        const low = ctx.getHpRatio(ctx.foe) < 0.5;
        ctx.dealDamage(ctx.side, ctx.foe, (up ? 28 : 20) + (low ? (up ? 14 : 10) : 0), '', ['dark']);
        if (low) ctx.heal(ctx.side, 8);
      }
    },
    void_annihilation: {
      id: 'void_annihilation', name: '虛空滅絕', rarity: 'legendary', theme: 'dark', tag: '過載',
      attackElements: ['dark'], overload: true, shopPrice: 70,
      condition: { type: 'needs', needs: { dark: 3 }, label: '3× 暗影' },
      getDesc(up) { return `打 ${up ? '<b class="up">44</b>' : '<b>32</b>'} 傷、翻倍並+${up ? '<b class="up">9</b>' : '6'} 毒且沉默 <b>2</b> 牌！`; },
      execute(ctx, up) { ctx.dealDamage(ctx.side, ctx.foe, up ? 44 : 32, '', ['dark']); ctx.doublePoison(ctx.foe, up ? 9 : 6); ctx.applySilence(ctx.foe, 2); }
    },

    // NEUTRAL (+6)
    quick_knuckle: {
      id: 'quick_knuckle', name: '連擊快拳', rarity: 'common', theme: 'neutral', tag: '連擊', multiHit: true,
      attackElements: ['earth'], overload: false, shopPrice: 24,
      condition: { type: 'pair', label: '一對 (2同)' },
      getDesc(up) { return `快速出拳 <b>2</b> 次，每次造成 ${up ? '<b class="up">6</b>' : '<b>4</b>'} 傷！`; },
      execute(ctx, up) {
        for (let i = 0; i < 2; i++) {
          if (ctx.getHp(ctx.foe) <= 0) break;
          ctx.dealDamage(ctx.side, ctx.foe, up ? 6 : 4, '', ['earth']);
        }
      }
    },
    coin_toss_strike: {
      id: 'coin_toss_strike', name: '金幣飛擲', rarity: 'common', theme: 'neutral', tag: '貪婪',
      attackElements: ['earth'], overload: false, shopPrice: 26,
      condition: { type: 'pair', label: '一對 (2同)' },
      getDesc(up) { return `造成 ${up ? '<b class="up">9</b>' : '<b>6</b>'} 傷並獲得 ${up ? '<b class="up">+9</b>' : '<b>+5</b>'} 金幣！`; },
      execute(ctx, up) { ctx.dealDamage(ctx.side, ctx.foe, up ? 9 : 6, '', ['earth']); ctx.stealGold(ctx.side, up ? 9 : 5); }
    },
    gambler_combo: {
      id: 'gambler_combo', name: '雙對豪賭', rarity: 'rare', theme: 'neutral', tag: '綜合',
      attackElements: ['earth'], overload: false, shopPrice: 44,
      condition: { type: 'twopair', label: '兩對 (AA+BB)' },
      getDesc(up) { return `打 ${up ? '<b class="up">22</b>' : '<b>16</b>'} 傷、獲 ${up ? '<b class="up">15</b>' : '<b>10</b>'} 甲並搶 ${up ? '<b class="up">+18</b>' : '<b>+12</b>'} 金！`; },
      execute(ctx, up) { ctx.dealDamage(ctx.side, ctx.foe, up ? 22 : 16, '', ['earth']); ctx.gainBlock(ctx.side, up ? 15 : 10); ctx.stealGold(ctx.side, up ? 18 : 12); }
    },
    chromatic_flare: {
      id: 'chromatic_flare', name: '三色輝光', rarity: 'rare', theme: 'neutral', tag: '萬能',
      attackElements: ['fire', 'light'], overload: false, shopPrice: 46,
      condition: { type: 'threediff', label: '三異 (3不同)' },
      getDesc(up) { return `打 ${up ? '<b class="up">21</b>' : '<b>15</b>'} 傷、+${up ? '<b class="up">2</b>' : '<b>1</b>'} 重擲並轉 <b>1</b> 萬能骰！`; },
      execute(ctx, up) { ctx.dealDamage(ctx.side, ctx.foe, up ? 21 : 15, '', ['fire', 'light']); ctx.grantReroll(up ? 2 : 1); ctx.convertToWild(ctx.side, 1, null); }
    },
    omni_aegis: {
      id: 'omni_aegis', name: '萬能奧術陣', rarity: 'epic', theme: 'neutral', tag: '萬能',
      attackElements: [], overload: false, shopPrice: 54,
      condition: { type: 'four', label: '四同 (4同)' },
      getDesc(up) { return `獲 ${up ? '<b class="up">38</b>' : '<b>28</b>'} 甲、轉 ${up ? '<b class="up">2</b>' : '<b>1</b>'} 萬能骰且<b>下次攻擊 ×2</b>！`; },
      execute(ctx, up) { ctx.gainBlock(ctx.side, up ? 38 : 28); ctx.convertToWild(ctx.side, up ? 2 : 1, null); ctx.grantDoubleAttack(); }
    },
    infinity_crown: {
      id: 'infinity_crown', name: '無限迴響冠', rarity: 'legendary', theme: 'neutral', tag: '大招',
      attackElements: ['fire', 'ice', 'wind', 'earth', 'light', 'dark'], overload: false, grantsEcho: true, shopPrice: 74,
      condition: { type: 'fourdiff', label: '四異 (4不同)' },
      getDesc(up) { return `打 ${up ? '<b class="up">34</b>' : '<b>24</b>'} 全屬傷、<b>全牌點亮</b>且下張發動 <b>2</b> 次！`; },
      execute(ctx, up) { ctx.dealDamage(ctx.side, ctx.foe, up ? 34 : 24, '', ['fire', 'ice', 'wind', 'earth', 'light', 'dark']); ctx.forceAllLitTurn(); ctx.grantEcho(ctx.side); }
    }
  };

  const ALL_CARD_IDS = Object.keys(CARD_DB);
  const NON_CURSE_CARD_IDS = ALL_CARD_IDS.filter(id => CARD_DB[id].type !== 'curse');
  const CARDS_BY_RARITY = {
    common:    NON_CURSE_CARD_IDS.filter(id => CARD_DB[id].rarity === 'common'),
    rare:      NON_CURSE_CARD_IDS.filter(id => CARD_DB[id].rarity === 'rare'),
    epic:      NON_CURSE_CARD_IDS.filter(id => CARD_DB[id].rarity === 'epic'),
    legendary: NON_CURSE_CARD_IDS.filter(id => CARD_DB[id].rarity === 'legendary')
  };

  /* =========================================================
     5. ARTIFACTS / RELICS DATABASE (27 Artifacts)
     ========================================================= */
  const RELIC_DB = {
    lava_core:          { id: 'lava_core',          rarity: 'rare',      rarityLabel: '稀有', color: '#FF4D00', shopPrice: 68, name: '熔岩核心',   desc: '打出🔥烈焰系卡牌時，令敵人 1 張手牌灼燒。' },
    permafrost_crystal: { id: 'permafrost_crystal', rarity: 'common',    rarityLabel: '普通', color: '#00F0FF', shopPrice: 50, name: '永凍水晶',   desc: '打出❄️冰霜系卡牌時，額外獲得 +3 點護甲。' },
    venom_dagger:       { id: 'venom_dagger',       rarity: 'common',    rarityLabel: '普通', color: '#00FF9D', shopPrice: 52, name: '劇毒匕首',   desc: '每次對敵人造成傷害時，額外施加 +1 層中毒。' },
    gale_boots:         { id: 'gale_boots',         rarity: 'rare',      rarityLabel: '稀有', color: '#00FF9D', shopPrice: 70, name: '疾風靴',     desc: '單回合出滿 4 張牌時，立刻造成 6 點傷害並獲得 6 點護甲（每回合限 1 次）。' },
    shadow_pendant:     { id: 'shadow_pendant',     rarity: 'legendary', rarityLabel: '傳說', color: '#B026FF', shopPrice: 95, name: '暗影吊墜',   desc: '敵人處於易傷或虛弱狀態時，玩家造成的傷害額外 +25%。' },
    lucky_clover:       { id: 'lucky_clover',       rarity: 'common',    rarityLabel: '普通', color: '#00FF9D', shopPrice: 50, name: '幸運四葉草', desc: '每回合重擲次數 +1。' },
    pair_amulet:        { id: 'pair_amulet',        rarity: 'rare',      rarityLabel: '稀有', color: '#FFF3B0', shopPrice: 68, name: '對子護符',   desc: '擲出「三條」或「葫蘆」組合時回復 4 血（每回合最多觸發 1 次）。' },
    arcane_prism:       { id: 'arcane_prism',       rarity: 'legendary', rarityLabel: '傳說', color: '#00F0FF', shopPrice: 92, name: '奧術稜鏡',   desc: '戰鬥開局第 1 回合，將第 1 粒骰強制轉為玩家卡組最常出現的元素。' },
    bastion_wall:       { id: 'bastion_wall',       rarity: 'legendary', rarityLabel: '傳說', color: '#FFB800', shopPrice: 95, name: '堅城壁壘',   desc: '打破護甲清零規則，每回合開始最多保留 10 點護甲。' },
    thorns_armor:       { id: 'thorns_armor',       rarity: 'common',    rarityLabel: '普通', color: '#FF4D00', shopPrice: 50, name: '荊棘魔甲',   desc: '被敵人攻擊命中時，反傷敵人 3 點傷害。' },
    cc_immunity:        { id: 'cc_immunity',        rarity: 'rare',      rarityLabel: '稀有', color: '#00F0FF', shopPrice: 72, name: '免控徽章',   desc: '每場戰鬥自動抵消玩家受到的第 1 次冰凍或沉默效果。' },
    vampire_fang:       { id: 'vampire_fang',       rarity: 'common',    rarityLabel: '普通', color: '#FF4D00', shopPrice: 54, name: '吸血獠牙',   desc: '每次戰鬥勝利後回復 8 點生命。' },
    goblin_vip:         { id: 'goblin_vip',         rarity: 'rare',      rarityLabel: '稀有', color: '#FFB800', shopPrice: 65, name: '紙箱怪會員卡', desc: '商店全部商品享受 8 折優惠！' },
    cornucopia:         { id: 'cornucopia',         rarity: 'legendary', rarityLabel: '傳說', color: '#FFB800', shopPrice: 90, name: '聚寶盆',     desc: '戰鬥勝利金幣獎勵 +40%！' },

    // --- 3 PLINKO-SYNERGY ARTIFACTS ---
    magnet_slime_core:  { id: 'magnet_slime_core',  rarity: 'rare',      rarityLabel: '彈珠·稀有', color: '#00FF9D', shopPrice: 70, name: '磁力史萊姆核', desc: '彈珠台命中金幣釘與治癒釘的收益翻倍（+4 金幣／+4 生命）！' },
    charged_peg_array:  { id: 'charged_peg_array',  rarity: 'rare',      rarityLabel: '彈珠·稀有', color: '#B026FF', shopPrice: 72, name: '充能釘陣',     desc: '彈珠台額外生成 4 粒紫色護甲釘，每撞中 1 粒令下場戰鬥開局獲得 +3 護甲！' },
    lucky_prism_mirror: { id: 'lucky_prism_mirror', rarity: 'legendary', rarityLabel: '彈珠·傳說', color: '#FFF3B0', shopPrice: 88, name: '幸運折射鏡',   desc: '彈珠台每累計撞滿 8 粒普通釘，觸發獲得 +5 金幣，或自動飲用隨機奧術藥水（回 12 血／+3 最大生命／下戰 +8 護甲）！' },

    // --- 3 BOSS-EXCLUSIVE DOUBLE-EDGED LEGENDARY ARTIFACTS ---
    sixth_demon_die:    { id: 'sixth_demon_die',    rarity: 'legendary', rarityLabel: 'Boss·魔物', color: '#B026FF', shopPrice: 120, isBossOnly: true, name: '第六魔骰', desc: '戰鬥中改為擲 <b>6 粒</b>元素骰，但每回合重擲上限固定為 <b>1 次</b>。' },
    berserk_hourglass:  { id: 'berserk_hourglass',  rarity: 'legendary', rarityLabel: 'Boss·雙刃', color: '#FF4D00', shopPrice: 120, isBossOnly: true, name: '狂暴沙漏', desc: '「過載」卡牌不再於下回合鎖定，但每回合開始固定損失 <b>2 點生命</b>。' },
    greed_crown:        { id: 'greed_crown',        rarity: 'legendary', rarityLabel: 'Boss·雙刃', color: '#FFB800', shopPrice: 120, isBossOnly: true, name: '貪婪王冠', desc: '戰鬥金幣獎勵 <b>+100%</b>，但紙箱商店所有商品漲價 <b>25%</b>。' },

    // --- 6 ARCHETYPE / BUILD ARTIFACTS ---
    absolute_zero_core: { id: 'absolute_zero_core', rarity: 'rare',      rarityLabel: '流派·稀有', color: '#00F0FF', shopPrice: 70, name: '極寒核心',   desc: '每次冰凍敵人骰子時，立刻造成 4 點冰傷並獲得 +4 護甲。' },
    phoenix_feather:    { id: 'phoenix_feather',    rarity: 'legendary', rarityLabel: '流派·傳說', color: '#FF4D00', shopPrice: 98, name: '不死鳥之羽', desc: '每場冒險限 1 次：抵擋致命一擊、回血至 35% 最大生命並灼燒敵方全部手牌！' },
    prismatic_prism:    { id: 'prismatic_prism',    rarity: 'legendary', rarityLabel: '流派·傳說', color: '#FFF3B0', shopPrice: 94, name: '五彩稜鏡',   desc: '單回合打出 3 種不同元素的卡牌時，獲 +1 重擲並造成 8 點全屬傷（每回合限 1 次）。' },
    alchemist_bag:      { id: 'alchemist_bag',      rarity: 'rare',      rarityLabel: '流派·稀有', color: '#00FF9D', shopPrice: 70, name: '煉金背包',   desc: '每場戰鬥開始為敵人施加 3 層中毒與 1 虛弱，且中毒觸發傷害額外 +2。' },
    vampire_chalice:    { id: 'vampire_chalice',    rarity: 'rare',      rarityLabel: '流派·稀有', color: '#FF4D00', shopPrice: 74, name: '吸血聖杯',   desc: '所有生命回復量 +35%，溢出最大生命的治療會等量轉化為護甲！' },
    elemental_conductor:{ id: 'elemental_conductor',rarity: 'rare',      rarityLabel: '流派·稀有', color: '#00F0FF', shopPrice: 72, name: '元素超導環', desc: '每次打出 ×1.5 弱點剋制傷害時，獲得 +4 護甲並施加 1 易傷（每回合最多 2 次）。' },
    astral_cube:        { id: 'astral_cube',        rarity: 'legendary', rarityLabel: '流派·傳說', color: '#00F0FF', shopPrice: 98, name: '星界魔方',   desc: '每場戰鬥第 1 回合開始時，自動將第 1 粒骰子轉化為【✨萬能骰】（並自動鎖定）！' }
  };
  const ALL_RELIC_IDS = Object.keys(RELIC_DB);
  const BOSS_RELIC_IDS = ALL_RELIC_IDS.filter(id => RELIC_DB[id].isBossOnly);
  const NORMAL_RELIC_IDS = ALL_RELIC_IDS.filter(id => !RELIC_DB[id].isBossOnly);

  /* =========================================================
     6. EXPANDED TIERED ENEMIES DATABASE (18 Monsters + 3 Bosses)
     ========================================================= */
  const MONSTER_TEMPLATES = [
    // --- TIER 1 (HP 22-42, 3-4 Basic Cards, maxRerolls = 1) ---
    {
      id: 'slime', tier: '第 1 層 · 普通', dungeonTier: 1, name: '軟泥史萊姆', sprite: 'slime',
      element: 'wind', weakness: 'fire', baseHp: 24,
      passiveId: 'acid_coat', passiveName: '黏液護膜', passiveShort: '開局獲3護甲',
      passiveDesc: '每回合開始自動獲得 3 點黏液護甲（第 1 層小怪每回合最多重擲 1 次）。',
      cards: ['wind_jab', 'earth_wall', 'pair_hit']
    },
    {
      id: 'tiny_goblin', tier: '第 1 層 · 普通', dungeonTier: 1, name: '紙箱小怪', sprite: 'tiny_goblin',
      element: 'earth', weakness: 'ice', baseHp: 28,
      passiveId: 'nimble_dodge', passiveName: '機靈防備', passiveShort: '回合末+2甲',
      passiveDesc: '回合結束時獲得 2 點護甲；善用基礎物理對擊。',
      cards: ['pair_hit', 'wind_jab', 'fire_strike']
    },
    {
      id: 'skeleton', tier: '第 1 層 · 普通', dungeonTier: 1, name: '骷髏兵', sprite: 'skeleton',
      element: 'dark', weakness: 'light', baseHp: 32,
      passiveId: 'bone_armor', passiveName: '骸骨拼裝', passiveShort: '開局獲5甲',
      passiveDesc: '戰鬥首回合獲得 5 點初始骨甲，牌組帶有基礎荊棘與沉默。',
      cards: ['earth_wall', 'pair_hit', 'dark_curse', 'thorn_shield']
    },
    {
      id: 'cave_bat', tier: '第 1 層 · 普通', dungeonTier: 1, name: '洞穴蝙蝠', sprite: 'cave_bat',
      element: 'dark', weakness: 'light', baseHp: 30,
      passiveId: 'minor_lifesteal', passiveName: '蝙蝠吸血', passiveShort: '命中回2血',
      passiveDesc: '每次對玩家造成生命傷害時，自身回復 2 點生命。',
      cards: ['vampire_fang_card', 'wind_jab', 'dark_curse']
    },
    {
      id: 'match_imp', tier: '第 1 層 · 普通', dungeonTier: 1, name: '火柴小鬼', sprite: 'match_imp',
      element: 'fire', weakness: 'ice', baseHp: 34,
      passiveId: 'spark_burn', passiveName: '微弱火星', passiveShort: '回合末45%灼燒牌',
      passiveDesc: '回合結束時有 45% 機率點燃玩家 1 張手牌。',
      cards: ['fire_strike', 'fire_spark', 'pair_hit']
    },
    {
      id: 'frost_sprite', tier: '第 1 層 · 普通', dungeonTier: 1, name: '冰露精靈', sprite: 'frost_sprite',
      element: 'ice', weakness: 'fire', baseHp: 36,
      passiveId: 'chill_aura', passiveName: '微寒凝露', passiveShort: '偶爾凍1骰',
      passiveDesc: '第 3 回合開始時偶爾冰凍玩家 1 粒骰子，擅長冰風基礎牌。',
      cards: ['ice_chip', 'earth_wall', 'fortune_wheel', 'gale_combo']
    },
    {
      id: 'goblin_king', tier: '第 1 層 · 守關 Boss', dungeonTier: 1, isBoss: true, name: '吸塵機魔王', sprite: 'goblin_king',
      element: 'earth', weakness: 'ice', baseHp: 65,
      passiveId: 'goblin_greed', passiveName: '王者號令', passiveShort: '開局+4甲灼1牌',
      passiveDesc: '每回合開始獲得 4 點護甲，並有 50% 機率點燃玩家 1 張牌。',
      cards: ['earth_wall', 'fire_spark', 'armor_breaker', 'pair_hit', 'greed_hand']
    },
    // --- TIER 1 NEW (+6 Monsters & Alternate Boss) ---
    {
      id: 'lava_larva', tier: '第 1 層 · 普通', dungeonTier: 1, name: '熔岩幼蟲', sprite: 'lava_larva',
      element: 'fire', weakness: 'ice', baseHp: 24,
      passiveId: 'warm_embers', passiveName: '餘溫', passiveShort: '受擊25%灼燒牌',
      passiveDesc: '受到玩家攻擊時，有 25% 機率點燃玩家 1 張隨機手牌。',
      cards: ['ember_bolt', 'cinder_guard', 'fire_strike']
    },
    {
      id: 'swamp_toad', tier: '第 1 層 · 普通', dungeonTier: 1, name: '沼澤毒蛙', sprite: 'swamp_toad',
      element: 'dark', weakness: 'fire', baseHp: 29,
      passiveId: 'toxic_mucus', passiveName: '黏液', passiveShort: '回合末施毒+1',
      passiveDesc: '回合結束時自動令玩家中毒層數 +1。',
      cards: ['poison_dart', 'blight_sip', 'earth_wall', 'pair_hit']
    },
    {
      id: 'sandstone_beetle', tier: '第 1 層 · 普通', dungeonTier: 1, name: '砂岩甲蟲', sprite: 'sandstone_beetle',
      element: 'earth', weakness: 'wind', baseHp: 35,
      passiveId: 'hard_shell', passiveName: '硬殼', passiveShort: '開局自帶10護甲',
      passiveDesc: '戰鬥開始時自帶 10 點堅硬岩殼護甲，搭配反傷與防禦穩步消耗。',
      cards: ['earth_wall', 'iron_bastion', 'stone_toss', 'thorn_shield']
    },
    {
      id: 'gale_pixie', tier: '第 1 層 · 普通', dungeonTier: 1, name: '狂風精靈', sprite: 'gale_pixie',
      element: 'wind', weakness: 'earth', baseHp: 27,
      passiveId: 'lightweight_hit', passiveName: '輕盈', passiveShort: '首擊額外+2傷',
      passiveDesc: '每回合首次發動的攻擊牌額外造成 +2 點疾風傷害。',
      cards: ['wind_jab', 'zephyr_twin', 'breeze_step', 'quick_knuckle']
    },
    {
      id: 'sunlight_sprout', tier: '第 1 層 · 普通', dungeonTier: 1, name: '聖光幼苗', sprite: 'sunlight_sprout',
      element: 'light', weakness: 'dark', baseHp: 24,
      passiveId: 'photosynthesis', passiveName: '光合', passiveShort: '回合末回2血',
      passiveDesc: '每回合結束時自動回復 2 點生命值。',
      cards: ['dawn_spark', 'earth_wall', 'pair_hit']
    },
    {
      id: 'mimic_chest', tier: '第 1 層 · 精英', dungeonTier: 1, isElite: true, name: '偽裝寶箱怪', sprite: 'mimic_chest',
      element: 'neutral', weakness: 'fire', baseHp: 44,
      passiveId: 'mimic_greed', passiveName: '貪婪', passiveShort: '擊殺+35金｜攻附易傷',
      passiveDesc: '每次攻擊命中都會附加 1 回合【易傷】；擊敗後額外掉落 +35 金幣！',
      cards: ['coin_toss_strike', 'pair_hit', 'quick_knuckle', 'greed_hand']
    },
    {
      id: 'giant_slime_king', tier: '第 1 層 · 守關 Boss', dungeonTier: 1, isBoss: true, name: '巨型毛線球王', sprite: 'giant_slime_king',
      element: 'earth', weakness: 'fire', baseHp: 70,
      passiveId: 'slime_split_regen', passiveName: '分裂再生', passiveShort: '首破半血回15血+10甲',
      passiveDesc: '生命首次跌破 50% 時立即分裂重組，回復 15 點生命並獲得 10 點護甲！',
      cards: ['earth_wall', 'poison_dart', 'blight_sip', 'thorn_shield', 'venom_sting']
    },

    // --- TIER 2 (HP 55-95, 4-5 Synergy Cards, maxRerolls = 2) ---
    {
      id: 'fire_goblin', tier: '第 2 層 · 進階', dungeonTier: 2, name: '烈焰紙箱怪', sprite: 'fire_goblin',
      element: 'fire', weakness: 'ice', baseHp: 62,
      passiveId: 'burn_on_hit', passiveName: '餘燼反撲', passiveShort: '受擊30%灼燒牌',
      passiveDesc: '每次受到玩家傷害時，有 30% 機率隨機灼燒玩家 1 張手牌。',
      cards: ['fire_strike', 'blaze_pair', 'flame_detonate', 'pair_hit']
    },
    {
      id: 'ice_mage', tier: '第 2 層 · 進階', dungeonTier: 2, name: '極冰法師', sprite: 'ice_mage',
      element: 'ice', weakness: 'fire', baseHp: 68,
      passiveId: 'auto_freeze_2', passiveName: '極寒領域', passiveShort: '每2回合凍1骰',
      passiveDesc: '每 2 回合開始時，自動冰凍玩家 1 粒元素骰。',
      cards: ['ice_chip', 'glacier_wall', 'gale_combo', 'divine_purify']
    },
    {
      id: 'venom_spider', tier: '第 2 層 · 進階', dungeonTier: 2, name: '劇毒蜘蛛', sprite: 'venom_spider',
      element: 'dark', weakness: 'fire', baseHp: 66,
      passiveId: 'poison_on_hit', passiveName: '毒液外殼', passiveShort: '受擊令玩家中毒+1',
      passiveDesc: '每次受到玩家傷害時，令玩家中毒層數 +1（穿透護甲扣血）。',
      cards: ['poison_dart', 'venom_sting', 'venom_catalyst', 'dark_curse']
    },
    {
      id: 'wind_blader', tier: '第 2 層 · 進階', dungeonTier: 2, name: '疾風劍客', sprite: 'wind_blader',
      element: 'wind', weakness: 'earth', baseHp: 64,
      passiveId: 'combo_blade', passiveName: '連斬劍勢', passiveShort: '同回合出牌傷+1',
      passiveDesc: '在同一回合內每打出一張牌，後續打出的每張牌傷害額外 +1。',
      cards: ['wind_jab', 'gale_combo', 'gale_storm', 'fortune_wheel', 'pair_hit']
    },
    {
      id: 'light_priest', tier: '第 2 層 · 進階', dungeonTier: 2, name: '聖光祭司', sprite: 'light_priest',
      element: 'light', weakness: 'dark', baseHp: 76,
      passiveId: 'regen_4', passiveName: '聖光庇護', passiveShort: '每回合回4血',
      passiveDesc: '每回合結束時自動回復 4 點生命值，並擅長淨化負面狀態。',
      cards: ['light_grace', 'divine_purify', 'dice_shift', 'four_diff_harmony']
    },
    {
      id: 'mad_alchemist', tier: '第 2 層 · 進階', dungeonTier: 2, name: '瘋狂鍊金師', sprite: 'mad_alchemist',
      element: 'dark', weakness: 'wind', baseHp: 78,
      passiveId: 'random_debuff', passiveName: '藥劑失控', passiveShort: '每回合隨機上異常',
      passiveDesc: '每回合開始時隨機對玩家施加中毒 +2、虛弱 1 回合或灼燒 1 張牌！',
      cards: ['poison_dart', 'fire_spark', 'venom_sting', 'two_pair_barrage', 'flame_detonate']
    },
    {
      id: 'ice_lich', tier: '第 2 層 · 守關 Boss', dungeonTier: 2, isBoss: true, name: '雪櫃巫妖', sprite: 'ice_lich',
      element: 'ice', weakness: 'fire', baseHp: 115,
      passiveId: 'lich_frost', passiveName: '絕對寒棺', passiveShort: '每回合+5甲並凍1骰',
      passiveDesc: '每 2 回合自動冰凍玩家 1 粒骰子，並每回合獲得 5 點護甲。',
      cards: ['ice_chip', 'glacier_wall', 'dark_curse', 'full_house_nova', 'venom_sting']
    },
    // --- TIER 2 NEW (+6 Monsters & Alternate Boss) ---
    {
      id: 'burst_fire_elem', tier: '第 2 層 · 進階', dungeonTier: 2, name: '爆裂火元素', sprite: 'burst_fire_elem',
      element: 'fire', weakness: 'ice', baseHp: 68,
      passiveId: 'detonate_burn', passiveName: '引爆', passiveShort: '著火牌再扣3血',
      passiveDesc: '玩家打出帶有【灼燒】的卡牌時，額外再承受 3 點引爆火焰傷害！',
      cards: ['fire_spark', 'flame_barrage', 'blaze_pair', 'pyro_overdrive']
    },
    {
      id: 'frost_wolf_hunter', tier: '第 2 層 · 進階', dungeonTier: 2, name: '霜狼獵手', sprite: 'frost_wolf_hunter',
      element: 'ice', weakness: 'fire', baseHp: 72,
      passiveId: 'prey_on_frozen', passiveName: '趁虛而入', passiveShort: '敵凍骰則攻傷+3',
      passiveDesc: '只要玩家場上有任一骰子被冰凍，霜狼獵手所有攻擊傷害額外 +3！',
      cards: ['ice_chip', 'icicle_lance', 'hail_tempest', 'frost_shield', 'pair_hit']
    },
    {
      id: 'plague_doctor', tier: '第 2 層 · 進階', dungeonTier: 2, name: '瘟疫醫生', sprite: 'plague_doctor',
      element: 'dark', weakness: 'light', baseHp: 76,
      passiveId: 'poison_leech', passiveName: '吸毒', passiveShort: '依玩家中毒回血',
      passiveDesc: '每回合結束依玩家當前中毒層數回復自身等量生命（單回合最多回 6 血）。',
      cards: ['poison_dart', 'blight_sip', 'venom_sting', 'abyss_shackle']
    },
    {
      id: 'thunder_banshee', tier: '第 2 層 · 進階', dungeonTier: 2, name: '雷霆女妖', sprite: 'thunder_banshee',
      element: 'wind', weakness: 'earth', baseHp: 66,
      passiveId: 'swift_speed', passiveName: '疾速', passiveShort: '每回合最多重擲3次',
      passiveDesc: '動作極度迅捷，敵方回合擁有額外 +1 次智能重擲（共 3 次）！',
      cards: ['wind_jab', 'gale_combo', 'tempest_slash', 'thunder_pulse', 'gale_storm']
    },
    {
      id: 'judgement_knight', tier: '第 2 層 · 進階', dungeonTier: 2, name: '審判騎士', sprite: 'judgement_knight',
      element: 'light', weakness: 'dark', baseHp: 88,
      passiveId: 'holy_armor', passiveName: '聖甲', passiveShort: '清1負面+4護甲',
      passiveDesc: '每回合開始自動清除自身 1 個負面狀態並獲得 4 點聖光護甲。',
      cards: ['light_grace', 'radiant_judgement', 'shield_slam', 'holy_barrier', 'armor_breaker']
    },
    {
      id: 'obsidian_guardian', tier: '第 2 層 · 進階', dungeonTier: 2, name: '黑曜石守衛', sprite: 'obsidian_guardian',
      element: 'earth', weakness: 'wind', baseHp: 94,
      passiveId: 'obsidian_spikes', passiveName: '尖刺', passiveShort: '有甲被擊反傷3',
      passiveDesc: '當黑曜石守衛身上持有護甲時，受到攻擊會向玩家反彈 3 點尖刺傷！',
      cards: ['earth_wall', 'thorn_shield', 'quake_stomp', 'magma_carapace', 'shield_slam']
    },
    {
      id: 'inferno_forge_god', tier: '第 2 層 · 守關 Boss', dungeonTier: 2, isBoss: true, name: '熾焰鍛造巨神', sprite: 'inferno_forge_god',
      element: 'fire', weakness: 'ice', baseHp: 125,
      passiveId: 'furnace_overheat', passiveName: '熔爐過熱', passiveShort: '每回初灼燒玩家1牌',
      passiveDesc: '每回合開始自動點燃玩家 1 張隨機手牌，搭配重擊與灼燒引爆粉碎防線！',
      cards: ['fire_spark', 'flame_barrage', 'blaze_pair', 'flame_detonate', 'triple_crush']
    },

    // --- TIER 3 (HP 110-175, 5-6 High-Tier Cards, maxRerolls = 2) ---
    {
      id: 'shadow_assassin', tier: '第 3 層 · 高階', dungeonTier: 3, name: '暗影刺客', sprite: 'shadow_assassin',
      element: 'dark', weakness: 'light', baseHp: 116,
      passiveId: 'immune_first_hit', passiveName: '幻影閃避', passiveShort: '每回合免首傷',
      passiveDesc: '每回合免疫受到的第 1 次傷害（多段連擊可突破幻影）。',
      cards: ['dark_curse', 'shadow_execute', 'vampire_claw', 'overload_thunder', 'gale_combo']
    },
    {
      id: 'rock_golem', tier: '第 3 層 · 高階', dungeonTier: 3, name: '岩石巨像', sprite: 'rock_golem',
      element: 'earth', weakness: 'wind', baseHp: 138,
      passiveId: 'keep_half_block', passiveName: '岩甲固守', passiveShort: '保留50%護甲',
      passiveDesc: '回合開始時保留 50% 剩餘護甲不清零，搭配盾牌猛擊造成爆發傷害。',
      cards: ['earth_wall', 'thorn_shield', 'shield_slam', 'armor_breaker', 'triple_crush']
    },
    {
      id: 'greedy_gambler', tier: '第 3 層 · 精英', dungeonTier: 3, isElite: true, name: '貪婪賭徒', sprite: 'greedy_gambler',
      element: 'neutral', weakness: 'fire', baseHp: 142,
      passiveId: 'gambler_armor', passiveName: '千王護體', passiveShort: '重擲獲3護甲',
      passiveDesc: '玩家每重擲 1 次骰子，貪婪賭徒自身立即獲得 3 點護甲！',
      cards: ['pair_hit', 'greed_hand', 'two_pair_barrage', 'element_transmute', 'four_diff_harmony', 'arcane_echo']
    },
    {
      id: 'blood_count', tier: '第 3 層 · 高階', dungeonTier: 3, name: '血腥伯爵', sprite: 'blood_count',
      element: 'dark', weakness: 'light', baseHp: 128,
      passiveId: 'crimson_drain', passiveName: '血族汲取', passiveShort: '高吸血+施易傷',
      passiveDesc: '攻擊造成生命傷害時回復 4 點生命，並施加 1 回合易傷！',
      cards: ['vampire_claw', 'blood_ritual', 'blood_feast', 'shadow_execute', 'two_pair_barrage']
    },
    {
      id: 'thunder_elemental', tier: '第 3 層 · 高階', dungeonTier: 3, name: '雷霆元素', sprite: 'thunder_elemental',
      element: 'light', weakness: 'earth', baseHp: 124,
      passiveId: 'storm_surge', passiveName: '高壓電場', passiveShort: '回合初電擊3傷',
      passiveDesc: '每回合開始時對玩家造成 3 點雷電感應傷害，擁有極高過載爆發力。',
      cards: ['overload_thunder', 'gale_storm', 'thunder_cataclysm', 'elemental_resonance', 'dice_shift']
    },
    {
      id: 'void_devourer', tier: '第 3 層 · 高階', dungeonTier: 3, name: '虛空吞噬者', sprite: 'void_devourer',
      element: 'dark', weakness: 'fire', baseHp: 154,
      passiveId: 'void_siphon', passiveName: '偷甲＋沉默', passiveShort: '竊取護甲並封牌',
      passiveDesc: '每 2 回合偷取玩家最多 6 點護甲為己用，並隨機沉默玩家 1 張牌！',
      cards: ['dark_curse', 'venom_catalyst', 'shadow_execute', 'arcane_echo', 'blood_feast', 'five_same_cataclysm']
    },
    {
      id: 'chaos_dice_lord', tier: '最終 Boss · 魔神', dungeonTier: 3, isBoss: true, name: '混沌骰子魔神', sprite: 'chaos_dice_lord',
      element: 'fire', weakness: 'light', baseHp: 210,
      passiveId: 'chaos_lord', passiveName: '混沌主宰', passiveShort: '回合末+6甲並灼燒',
      passiveDesc: '每回合結束獲得 6 點混沌護甲並灼燒玩家 1 張手牌，駕馭全部 6 張傳說級毀滅牌陣！',
      cards: ['blaze_pair', 'glacier_wall', 'thunder_cataclysm', 'overload_thunder', 'elemental_resonance', 'five_same_cataclysm']
    },
    // --- TIER 3 NEW (+6 Monsters & Alternate Final Boss) ---
    {
      id: 'hellhound_cerberus', tier: '第 3 層 · 高階', dungeonTier: 3, name: '三頭看門犬', sprite: 'hellhound_cerberus',
      element: 'fire', weakness: 'ice', baseHp: 134,
      passiveId: 'savage_bite', passiveName: '狂噬', passiveShort: '多段攻每段+2傷',
      passiveDesc: '極度殘暴：所有多段攻擊卡牌每段傷害額外 +2，搭配灼燒撕碎防禦！',
      cards: ['flame_barrage', 'gale_combo', 'tempest_slash', 'blaze_pair', 'flame_detonate']
    },
    {
      id: 'permafrost_empress', tier: '第 3 層 · 高階', dungeonTier: 3, name: '永凍女皇', sprite: 'permafrost_empress',
      element: 'ice', weakness: 'fire', baseHp: 148,
      passiveId: 'absolute_frost_domain', passiveName: '極寒領域', passiveShort: '每回凍1骰+依凍骰獲甲',
      passiveDesc: '每回合開始固定冰凍玩家 1 粒骰，並依玩家總冰凍骰數 ×4 獲得護甲！',
      cards: ['glacier_wall', 'permafrost_spikes', 'cryo_shatter', 'aurora_zero', 'full_house_nova']
    },
    {
      id: 'nether_necromancer', tier: '第 3 層 · 高階', dungeonTier: 3, name: '冥界死靈法師', sprite: 'nether_necromancer',
      element: 'dark', weakness: 'light', baseHp: 142,
      passiveId: 'withering_drain', passiveName: '凋零', passiveShort: '回合末吸取4血',
      passiveDesc: '每回合結束汲取玩家 4 點生命值並等量治療自身，善用沉默與毒爆。',
      cards: ['dark_curse', 'venom_explosion', 'nightmare_scythe', 'abyss_shackle', 'vampire_claw']
    },
    {
      id: 'hurricane_titan', tier: '第 3 層 · 高階', dungeonTier: 3, name: '颶風泰坦', sprite: 'hurricane_titan',
      element: 'wind', weakness: 'earth', baseHp: 152,
      passiveId: 'storm_core', passiveName: '風暴核心', passiveShort: '第3張牌效果×2',
      passiveDesc: '每回合打出的第 3 張卡牌自動獲得回響加持，發動兩次恐怖連擊！',
      cards: ['wind_jab', 'cyclone_shift', 'sky_typhoon', 'tempest_slash', 'gale_storm', 'elemental_resonance']
    },
    {
      id: 'fallen_seraph', tier: '第 3 層 · 高階', dungeonTier: 3, name: '墮落貓天使', sprite: 'fallen_seraph',
      element: 'light', weakness: 'dark', baseHp: 162,
      passiveId: 'blazing_wings', passiveName: '熾熱羽翼', passiveShort: '回合末回6血＋攻永久+1',
      passiveDesc: '每回合結束回復 6 點生命並令自身攻擊傷害永久 +1！',
      cards: ['radiant_judgement', 'overload_thunder', 'sanctuary_hymn', 'blaze_pair', 'seraph_decree']
    },
    {
      id: 'chaos_arcanist', tier: '第 3 層 · 精英', dungeonTier: 3, isElite: true, name: '混沌秘術師', sprite: 'chaos_arcanist',
      element: 'neutral', weakness: 'light', baseHp: 176,
      passiveId: 'chaotic_magic', passiveName: '混亂魔力', passiveShort: '每回隨機施異常狀態',
      passiveDesc: '每回合開始隨機對玩家施加易傷、虛弱或 2 層中毒，並掌控高干擾星界牌陣！',
      cards: ['gambler_combo', 'two_pair_barrage', 'abyss_shackle', 'four_diff_harmony', 'arcane_echo', 'infinity_crown']
    },
    {
      id: 'astral_devourer_dragon', tier: '最終 Boss · 魔龍', dungeonTier: 3, isBoss: true, name: '星界吞噬龍', sprite: 'astral_devourer_dragon',
      element: 'light', weakness: 'dark', baseHp: 225,
      passiveId: 'dragon_might_growth', passiveName: '龍威成長', passiveShort: '每過1回合攻永久+2',
      passiveDesc: '太古星界巨龍：每經過 1 個回合，所有攻擊牌傷害永久 +2，拖入後期將難以招架！',
      cards: ['overload_thunder', 'shadow_execute', 'blood_feast', 'four_diff_harmony', 'elemental_resonance', 'infinity_crown']
    }
  ];

  /* =========================================================
     7. CARD RUNE ENCHANTMENTS (8 Affixes)
     ========================================================= */
  const ENCHANT_DB = {
    lifesteal: { id: 'lifesteal', icon: '🩸', name: '嗜血', badge: '[🩸嗜血]', color: '#FF4D6D', weight: 1.0, rarity: 'normal', desc: '打出此卡額外回復 3 點生命' },
    fortify:   { id: 'fortify',   icon: '🛡️', name: '堅毅', badge: '[🛡️堅毅]', color: '#00F0FF', weight: 1.0, rarity: 'normal', desc: '打出此卡額外獲得 4 點護甲' },
    venom:     { id: 'venom',     icon: '☠️', name: '劇毒', badge: '[☠️劇毒]', color: '#B026FF', weight: 1.0, rarity: 'normal', desc: '打出此卡額外施加 2 層中毒' },
    ember:     { id: 'ember',     icon: '🔥', name: '餘燼', badge: '[🔥餘燼]', color: '#FF4D00', weight: 1.0, rarity: 'normal', desc: '打出此卡額外灼燒敵人 1 張牌' },
    frost:     { id: 'frost',     icon: '❄️', name: '霜寒', badge: '[❄️霜寒]', color: '#38BDF8', weight: 1.0, rarity: 'normal', desc: '打出此卡有 50% 機率冰凍敵人 1 粒骰' },
    energize:  { id: 'energize',  icon: '🔋', name: '充能', badge: '[🔋充能]', color: '#00FF9D', weight: 1.0, rarity: 'normal', desc: '每場戰鬥此卡首次打出，本回合重擲 +1' },
    treasure:  { id: 'treasure',  icon: '🪙', name: '聚財', badge: '[🪙聚財]', color: '#FFB800', weight: 1.0, rarity: 'normal', desc: '每場戰鬥此卡首次打出，額外獲得 +5 金幣' },
    swift:     { id: 'swift',     icon: '⚡', name: '輕盈', badge: '[⚡輕盈]', color: '#FFF3B0', weight: 0.45, rarity: 'rare',  desc: '自動降低 1 階骰子需求（若已為最低門檻則改為數值效果額外 +4）' }
  };
  const ALL_ENCHANT_IDS = Object.keys(ENCHANT_DB);

  /* =========================================================
     8. TAVERN TALENT TREE & ARCANE SHARDS
     ========================================================= */
  const SHARD_REWARDS = { perNode: 5, perElite: 15, perBoss: 40, victoryBonus: 100 };

  const TALENT_BRANCHES = [
    { id: 'combat',  name: '⚔️ 戰鬥分支',        color: '#FF4D00', glow: 'rgba(255, 77, 0, 0.35)',   subtitle: '生命、起手護盾與元素爆發強化' },
    { id: 'explore', name: '🧭 探索與彈珠分支',  color: '#00FF9D', glow: 'rgba(0, 255, 157, 0.35)',  subtitle: '起始金幣、商店特權與 Plinko 收益' },
    { id: 'fate',    name: '🔮 命運分支',        color: '#B026FF', glow: 'rgba(176, 38, 255, 0.38)', subtitle: '掉寶氣運、碎片收割與開局附魔' }
  ];

  const TALENT_NODES = {
    vital_spring: {
      id: 'vital_spring', branch: 'combat', tier: 1, icon: '❤️', name: '生命湧泉',
      maxLv: 5, costs: [15, 25, 35, 50, 70], isApex: false, requiresBranchPts: 0,
      getDesc(lv) { return `開局最大生命值 +6／級（目前 +${lv * 6} 最大生命，滿級 +30）。`; }
    },
    start_shield: {
      id: 'start_shield', branch: 'combat', tier: 2, icon: '🛡️', name: '開局護盾',
      maxLv: 3, costs: [20, 35, 55], isApex: false, requiresBranchPts: 0,
      getDesc(lv) { return `每場戰鬥第 1 回合開始獲得 +4 護甲／級（目前 +${lv * 4} 護甲，最高 +12）。`; }
    },
    elem_resonance: {
      id: 'elem_resonance', branch: 'combat', tier: 3, icon: '💥', name: '元素共鳴',
      maxLv: 3, costs: [25, 45, 70], isApex: false, requiresBranchPts: 0,
      getDesc(lv) { return `元素弱點克制倍率 +0.1×／級（目前 ×${(1.5 + lv * 0.1).toFixed(1)}，最高 ×1.8）。`; }
    },
    heritage_chest: {
      id: 'heritage_chest', branch: 'combat', tier: 4, icon: '🏺', name: '傳承寶盒',
      maxLv: 1, costs: [90], isApex: true, requiresBranchPts: 3,
      getDesc() { return '【頂點突破】開局隨機獲得 1 件「普通」貓咪寶物（需戰鬥分支前置任意 3 級）。'; }
    },

    starter_gold: {
      id: 'starter_gold', branch: 'explore', tier: 1, icon: '💰', name: '初始盤纏',
      maxLv: 4, costs: [15, 25, 35, 50], isApex: false, requiresBranchPts: 0,
      getDesc(lv) { return `開局初始金幣 +20／級（目前 +${lv * 20} 金幣，總起手 ${40 + lv * 20} 金幣）。`; }
    },
    tavern_vip: {
      id: 'tavern_vip', branch: 'explore', tier: 2, icon: '🎫', name: '貓咖啡貴賓',
      maxLv: 3, costs: [25, 40, 60], isApex: false, requiresBranchPts: 0,
      getDesc(lv) { return `紙箱商店開放免費刷新 1 次，且全店商品減價 5%／級（目前 -${lv * 5}%）。`; }
    },
    slime_blessing: {
      id: 'slime_blessing', branch: 'explore', tier: 3, icon: '🟢', name: '史萊姆祝福',
      maxLv: 3, costs: [25, 40, 60], isApex: false, requiresBranchPts: 0,
      getDesc(lv) { return `Plinko 彈珠台每級額外生成 +1 粒金幣釘與 +1 粒治癒釘（目前各 +${lv} 粒）。`; }
    },

    high_insight: {
      id: 'high_insight', branch: 'fate', tier: 1, icon: '✨', name: '高階洞察',
      maxLv: 3, costs: [25, 40, 60], isApex: false, requiresBranchPts: 0,
      getDesc(lv) { return `戰後選牌高稀有度卡牌出現機率提升 +5%／級（目前 +${lv * 5}%）。`; }
    },
    shard_harvest: {
      id: 'shard_harvest', branch: 'fate', tier: 2, icon: '💎', name: '碎片收割',
      maxLv: 3, costs: [20, 35, 55], isApex: false, requiresBranchPts: 0,
      getDesc(lv) { return `冒險結束結算「貓掌碎片」額外 +15%／級（目前 +${lv * 15}%）。`; }
    },
    enchant_enlighten: {
      id: 'enchant_enlighten', branch: 'fate', tier: 3, icon: '📜', name: '附魔啟蒙',
      maxLv: 1, costs: [90], isApex: true, requiresBranchPts: 3,
      getDesc() { return '【頂點突破】開啟新局時，隨機為 1 張初始卡牌鑲嵌 1 個隨機奧術符文（需命運分支前置任意 3 級）。'; }
    }
  };
  const ALL_TALENT_IDS = Object.keys(TALENT_NODES);

  /* =========================================================
     9. CAT ACHIEVEMENTS (meta loop: earn paw shards -> talents)
     One-time claims only. Rewards are deliberately conservative:
     the full set totals 565 shards vs 1235 to max every talent,
     so achievements speed up the early tree without replacing runs.
     metric keys are resolved in game.js getAchievementProgress().
     ========================================================= */
  const ACHIEVEMENTS = [
    { id: 'first_paw',      icon: '🐾', name: '第一爪',       desc: '贏得第 1 場戰鬥',            metric: 'battleWins',       target: 1,  reward: 15 },
    { id: 'paw_patrol_10',  icon: '🐱', name: '巡邏小貓',     desc: '累計贏得 10 場戰鬥',          metric: 'battleWins',       target: 10, reward: 25 },
    { id: 'paw_patrol_30',  icon: '🦁', name: '巷口小霸王',   desc: '累計贏得 30 場戰鬥',          metric: 'battleWins',       target: 30, reward: 40 },
    { id: 'elite_scratcher',icon: '😼', name: '精英抓抓手',   desc: '擊敗第 1 隻精英怪',           metric: 'eliteWins',        target: 1,  reward: 15 },
    { id: 'elite_hunter',   icon: '🐆', name: '精英獵貓',     desc: '累計擊敗 10 隻精英怪',         metric: 'eliteWins',        target: 10, reward: 40 },
    { id: 'boss_bopper',    icon: '👑', name: '拍拍守關獸',   desc: '擊敗第 1 隻守關 Boss',        metric: 'bossWins',         target: 1,  reward: 25 },
    { id: 'boss_bopper_5',  icon: '🏰', name: '城堡巡守貓',   desc: '累計擊敗 5 隻守關 Boss',       metric: 'bossWins',         target: 5,  reward: 50 },
    { id: 'nine_lives',     icon: '🙀', name: '九命貓',       desc: '第一次倒下——貓有九條命，唔怕！', metric: 'deaths',           target: 1,  reward: 10 },
    { id: 'home_hero',      icon: '🏠', name: '屋企守護者',   desc: '第一次通關全部 3 大層',        metric: 'wins',             target: 1,  reward: 60 },
    { id: 'home_hero_3',    icon: '🌟', name: '傳說勇者喵',   desc: '累計通關 3 次',               metric: 'wins',             target: 3,  reward: 80 },
    { id: 'explorer_5',     icon: '🧭', name: '好奇貓',       desc: '出發冒險 5 局',               metric: 'runs',             target: 5,  reward: 15 },
    { id: 'explorer_15',    icon: '🗺️', name: '老江湖貓',     desc: '出發冒險 15 局',              metric: 'runs',             target: 15, reward: 30 },
    { id: 'card_collector', icon: '🃏', name: '卡牌收藏家',   desc: '收集（使用過）15 種卡牌',       metric: 'cardsSeen',        target: 15, reward: 20 },
    { id: 'card_master',    icon: '📚', name: '卡牌圖書館貓', desc: '收集（使用過）30 種卡牌',       metric: 'cardsSeen',        target: 30, reward: 35 },
    { id: 'monster_spotter',icon: '👀', name: '眼利貓',       desc: '遭遇 10 種怪物',              metric: 'monstersSeen',     target: 10, reward: 15 },
    { id: 'monster_tamer',  icon: '🐾', name: '馴獸貓',       desc: '擊敗過 10 種唔同怪物',          metric: 'monstersDefeated', target: 10, reward: 30 },
    { id: 'treasure_cat',   icon: '🏺', name: '尋寶貓',       desc: '獲得過 5 件貓咪寶物',          metric: 'relicsSeen',       target: 5,  reward: 20 },
    { id: 'treasure_hoard', icon: '💎', name: '寶物山大王',   desc: '獲得過 12 件貓咪寶物',         metric: 'relicsSeen',       target: 12, reward: 40 }
  ];

  window.ARCANE_DATA = {
    ELEMENTS,
    DIE_FACES,
    CARD_RARITY_META,
    NODE_TYPE_META,
    DROP_RATE_TABLES,
    POTION_DB,
    COMBAT_POTION_IDS,
    SHOP_SERVICES,
    PLINKO_BALLS,
    ALL_PLINKO_BALL_IDS,
    CLASS_DB,
    CARD_DB,
    ALL_CARD_IDS,
    NON_CURSE_CARD_IDS,
    CARDS_BY_RARITY,
    RELIC_DB,
    ALL_RELIC_IDS,
    BOSS_RELIC_IDS,
    NORMAL_RELIC_IDS,
    MONSTER_TEMPLATES,
    ENCHANT_DB,
    ALL_ENCHANT_IDS,
    SHARD_REWARDS,
    TALENT_BRANCHES,
    TALENT_NODES,
    ALL_TALENT_IDS,
    ACHIEVEMENTS
  };
})();
