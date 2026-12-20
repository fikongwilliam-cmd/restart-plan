/* 重启计划 · 居家静音版数据 */
(function () {
  const exercises = {
    'backpack-squat': {
      id: 'backpack-squat',
      name: '背包深蹲',
      target: '3 组 × 10–12 次',
      measure: '次',
      targetLow: 10,
      targetHigh: 12,
      loadable: true,
      demo: 'backpack-squat',
      cues: [
        '双脚与肩同宽，脚尖微外八；背包抱在胸前，贴近身体。',
        '先把屁股向后坐，再屈膝下蹲，膝盖始终对准脚尖方向。',
        '下放 2 秒，到椅子高度或舒适深度停一下，脚掌发力站起。'
      ],
      mistakes: [
        '膝盖内扣 → 膝关节压力增加，久了容易膝前痛。',
        '弓腰、低头 → 腰椎代偿，负重时更容易闪腰。',
        '脚跟离地 → 重心前移，膝和脚踝更累。'
      ],
      quietNote: '全程无跳跃；用椅子控制深度，轻起轻放。',
      alternate: '膝盖不适：减小下蹲幅度。体力差：先做徒手椅子深蹲。'
    },
    'incline-pushup': {
      id: 'incline-pushup',
      name: '桌沿上斜俯卧撑',
      target: '3 组 × 8–12 次',
      measure: '次',
      targetLow: 8,
      targetHigh: 12,
      loadable: false,
      demo: 'incline-pushup',
      cues: [
        '双手略宽于肩，撑在稳固桌沿；身体从头到脚成一条直线。',
        '肘部向斜后方约 45°，胸口靠近桌沿再推起。',
        '推起呼气，下放吸气；不要耸肩。'
      ],
      mistakes: [
        '塌腰或撅屁股 → 腰椎压力增大，练完腰酸。',
        '手肘过度外展 → 肩前侧受挤压，容易肩痛。',
        '用带轮或折叠桌 → 桌子滑动可能摔倒，先检查稳固。'
      ],
      quietNote: '无噪声；做不了就改跪姿俯卧撑。',
      alternate: '更简单：手撑得更高（窗台或墙）。更难：脚后移或降低手的高度。'
    },
    'backpack-row': {
      id: 'backpack-row',
      name: '背包单臂划船',
      target: '3 组 × 10–12 次/侧',
      measure: '次',
      targetLow: 10,
      targetHigh: 12,
      perSide: true,
      loadable: true,
      demo: 'backpack-row',
      cues: [
        '一手扶椅背，髋部折叠，背保持平直。',
        '另一手抓背包带，肘贴身体向髋部拉，顶峰停 1 秒。',
        '慢放回，不要甩身体。'
      ],
      mistakes: [
        '耸肩 → 颈肩代偿，越练越紧。',
        '弓背或身体上下晃动 → 腰椎压力大，也是借力。',
        '只用手臂拉 → 背部没练到，手先酸。'
      ],
      quietNote: '无噪声。',
      alternate: '把背包放在椅子上，另一手扶稳；腰部不适可站直一些。'
    },
    'single-leg-glute-bridge': {
      id: 'single-leg-glute-bridge',
      name: '单腿臀桥',
      target: '3 组 × 10–12 次/侧',
      measure: '次',
      targetLow: 10,
      targetHigh: 12,
      perSide: true,
      loadable: false,
      demo: 'glute-bridge',
      cues: [
        '仰卧屈膝，脚踩地，脚跟离屁股约一拳。',
        '抬起一条腿，支撑腿脚跟发力把髋顶起，顶峰夹臀停 1 秒。',
        '腰不要反弓，肋骨不外翻；慢慢放下。'
      ],
      mistakes: [
        '用腰把身体顶起来 → 下背酸痛。',
        '膝盖内扣 → 膝关节受力不均。',
        '脖子用力顶地 → 颈部紧绷。'
      ],
      quietNote: '无噪声。',
      alternate: '做不了单腿就双腿臀桥，再逐步过渡。'
    },
    plank: {
      id: 'plank',
      name: '平板支撑',
      target: '3 组 × 40–60 秒',
      measure: '秒',
      targetLow: 40,
      targetHigh: 60,
      loadable: false,
      demo: 'plank',
      cues: [
        '肘在肩正下方，前臂平行贴地。',
        '头、背、臀、腿成一条直线；收腹夹臀。',
        '正常呼吸，不憋气；到时间就停。'
      ],
      mistakes: [
        '塌腰 → 腰椎受压，容易腰痛。',
        '屁股撅太高 → 核心偷懒，训练效果差。',
        '憋气 → 血压升高、头晕。'
      ],
      quietNote: '无噪声。',
      alternate: '标准太难就跪姿平板，保持身体成一条直线。'
    },
    'calf-raise': {
      id: 'calf-raise',
      name: '扶墙提踵',
      target: '3 组 × 15–20 次',
      measure: '次',
      targetLow: 15,
      targetHigh: 20,
      loadable: false,
      demo: 'calf-raise',
      cues: [
        '手扶墙，膝盖微屈不锁死。',
        '脚跟慢慢抬到最高点，停 1 秒。',
        '用 3 秒慢慢放下，脚尖轻放。'
      ],
      mistakes: [
        '快速弹震 → 跟腱负担大。',
        '脚踝向外翻 → 容易崴脚。',
        '身体前后晃 → 站不稳。'
      ],
      quietNote: '慢起慢落，脚尖轻放，楼下友好。',
      alternate: '想加强可单腿提踵；平衡差就扶稳墙。'
    },
    'reverse-lunge': {
      id: 'reverse-lunge',
      name: '反向弓步',
      target: '3 组 × 8–10 次/侧',
      measure: '次',
      targetLow: 8,
      targetHigh: 10,
      perSide: true,
      loadable: false,
      demo: 'reverse-lunge',
      cues: [
        '一脚向后迈一大步，前脚全掌踩实。',
        '下蹲到前膝约 90°，后膝靠近地面但不磕地。',
        '前脚发力站回；扶墙保持平衡也行。'
      ],
      mistakes: [
        '前膝内扣 → 膝关节压力大。',
        '步幅太小 → 膝盖过度前移，膝前侧不适。',
        '身体前倾或弓背 → 腰部代偿。'
      ],
      quietNote: '无跳跃，全程可控。',
      alternate: '第 4 周后若要进阶，可换保加利亚分腿蹲（后脚搭椅）。'
    },
    'bulgarian-split-squat': {
      id: 'bulgarian-split-squat',
      name: '保加利亚分腿蹲',
      target: '3 组 × 8–10 次/侧',
      measure: '次',
      targetLow: 8,
      targetHigh: 10,
      perSide: true,
      loadable: false,
      demo: 'bulgarian-split-squat',
      cues: [
        '后脚脚背轻搭在稳固椅面上，前脚向前迈一大步，前脚全掌踩实。',
        '身体保持直立，重心放在前脚；慢慢下蹲，前膝朝脚尖方向。',
        '前脚发力站起；后脚只是搭着，不要用后脚蹬地。'
      ],
      mistakes: [
        '前膝内扣 → 膝关节压力大。',
        '椅子不稳或后脚放太高 → 容易失衡摔倒。',
        '前脚离椅子太近 → 膝盖过度前移、蹲不下去。'
      ],
      quietNote: '无跳跃；椅子靠墙放稳，后脚轻放，不要踢椅子。',
      alternate: '下肢还不稳、膝盖不舒服就切回反向弓步；第 4 周后再尝试。'
    },
    'water-jug-press': {
      id: 'water-jug-press',
      name: '水桶推举 / Pike 俯卧撑',
      target: '3 组 × 10–12 次',
      measure: '次',
      targetLow: 10,
      targetHigh: 12,
      loadable: true,
      demo: 'water-jug-press',
      cues: [
        '双手各提一个水桶或水瓶，核心收紧，肋骨不外翻。',
        '推起时呼气，到头顶不锁死肘；下放到肩膀或耳朵高度。',
        'Pike 版本：手撑地、臀部抬高，头顶向地面，肘向后。'
      ],
      mistakes: [
        '腰过度反弓 → 下背痛。',
        '耸肩或用惯性甩 → 颈肩紧、肩关节风险。',
        '水桶太重硬推 → 肩部受伤；先用 1.5L 水瓶。'
      ],
      quietNote: '无噪声。',
      alternate: '水桶太重换水瓶；想练自重可做 Pike 俯卧撑，做不了就手撑椅子。'
    },
    'double-arm-row': {
      id: 'double-arm-row',
      name: '俯身背包双臂划船',
      target: '3 组 × 12–15 次',
      measure: '次',
      targetLow: 12,
      targetHigh: 15,
      loadable: true,
      demo: 'double-arm-row',
      cues: [
        '双脚与肩同宽，屈髋前倾约 45°，背保持平直。',
        '双手抓住背包带，向腹部拉，肩胛骨向中间夹。',
        '慢放回，别用身体上下起伏借力。'
      ],
      mistakes: [
        '弓背 → 腰椎压力大。',
        '耸肩 → 颈肩代偿。',
        '甩身体 → 惯性借力，背部刺激不够且腰易累。'
      ],
      quietNote: '无噪声。',
      alternate: '背酸时站直一点，或改单臂划船。'
    },
    'single-leg-rdl': {
      id: 'single-leg-rdl',
      name: '单腿罗马尼亚硬拉',
      target: '3 组 × 8–10 次/侧',
      measure: '次',
      targetLow: 8,
      targetHigh: 10,
      perSide: true,
      loadable: true,
      demo: 'single-leg-rdl',
      cues: [
        '单脚站立，一手扶墙，支撑腿微屈。',
        '屁股向后推，另一条腿向后伸，躯干前倾，背保持平直。',
        '感到大腿后侧拉伸后，夹臀站起；膝盖不锁死。'
      ],
      mistakes: [
        '弓背去够地面 → 腰椎受力。',
        '支撑腿膝盖锁死 → 平衡差、膝压力大。',
        '转头看地或猛起 → 容易失去平衡。'
      ],
      quietNote: '无噪声。',
      alternate: '平衡差先扶墙，或先做双腿罗马尼亚硬拉。'
    },
    'side-plank': {
      id: 'side-plank',
      name: '侧平板支撑',
      target: '3 组 × 30 秒/侧',
      measure: '秒',
      targetLow: 30,
      targetHigh: 30,
      perSide: true,
      loadable: false,
      demo: 'side-plank',
      cues: [
        '侧卧，肘在肩正下方，前臂贴地。',
        '髋部抬离地面，头、肩、髋、脚成一条直线。',
        '收紧核心，正常呼吸；每侧 30 秒。'
      ],
      mistakes: [
        '髋掉向地面 → 腰部代偿。',
        '耸肩或头歪 → 颈肩紧。',
        '憋气 → 头晕。'
      ],
      quietNote: '无噪声。',
      alternate: '太难就屈膝侧平板（膝盖弯曲撑地）。'
    },
    'farmer-carry': {
      id: 'farmer-carry',
      name: '农夫行走',
      target: '3 组 × 40 秒',
      measure: '秒',
      targetLow: 40,
      targetHigh: 60,
      loadable: true,
      demo: 'farmer-carry',
      cues: [
        '双手各提一袋重书或水桶，挺胸收腹，肩胛下沉。',
        '小步平稳走，身体不左右晃，核心收紧。',
        '轻拿轻放，不要扔。'
      ],
      mistakes: [
        '弯腰驼背 → 腰椎压力大。',
        '耸肩 → 颈肩紧。',
        '步子太大或太快 → 容易失衡。'
      ],
      quietNote: '轻拿轻放，适合楼下。',
      alternate: '太重就减书；空间小就原地站稳提 30 秒。'
    }
  };

  const routineA = [
    'backpack-squat',
    'incline-pushup',
    'backpack-row',
    'single-leg-glute-bridge',
    'plank',
    'calf-raise'
  ];

  const routineB = [
    'reverse-lunge',
    'water-jug-press',
    'double-arm-row',
    'single-leg-rdl',
    'side-plank',
    'farmer-carry'
  ];

  const drills = [
    {
      id: 'single-leg-catch',
      name: '单脚站立抛接袜子团',
      target: '30 秒/侧 × 2',
      demo: 'single-leg-catch',
      cues: [
        '单脚站稳，膝盖微屈；核心收紧。',
        '把袜子团向上抛约 30cm，眼睛跟球，另一手接住。',
        '站不稳就扶墙，抛低一点。'
      ],
      mistakes: [
        '弯腰够球 → 失去平衡。',
        '抛太高 → 反应不过来，容易砸到东西。',
        '憋气 → 头晕。'
      ],
      quietNote: '袜子团很轻，落地几乎无声。'
    },
    {
      id: 'wall-catch',
      name: '对墙抛接软球',
      target: '30 秒 × 2',
      demo: 'wall-catch',
      cues: [
        '离墙约 1.5 米，用软球或袜子团。',
        '手腕柔和抛向墙面，接反弹球；眼睛盯球。',
        '站不稳可一脚在前；别用网球猛砸白墙。'
      ],
      mistakes: [
        '硬球砸墙 → 墙面印子和噪声，楼下可能听到。',
        '站太近 → 反应时间不足。',
        '弯腰捡球太急 → 容易磕碰。'
      ],
      quietNote: '用袜子团或软球，轻抛轻接。'
    },
    {
      id: 'side-shuffle',
      name: '侧滑步急停',
      target: '5 次 × 2',
      demo: 'side-shuffle',
      cues: [
        '屈膝降重心，双脚不并拢、不交叉。',
        '向侧滑 3–4 步，急停稳住重心，再转身。',
        '前脚掌着地，动作轻，别跳。'
      ],
      mistakes: [
        '站太直 → 重心不稳。',
        '膝盖内扣 → 膝压力大。',
        '急停时脚踝外翻 → 容易扭伤。'
      ],
      quietNote: '用前脚掌轻滑，不跳不跺脚。'
    }
  ];

  const cardio = {
    zone2: {
      id: 'zone2',
      name: 'Zone 2 有氧',
      target: '30 分钟',
      demo: 'brisk-walk',
      cues: [
        '快走、原地轻踏步、骑车或慢跑都行。',
        '强度标准：能说完整句子，但不能唱歌。',
        '不用追求速度，能持续 30 分钟最重要。'
      ],
      mistakes: [
        '一上来就冲刺 → 心率过高、第二天更累。',
        '低头弓背走 → 颈肩和腰背酸。',
        '原地跺脚 → 楼下有声音；用前脚掌轻落地。'
      ],
      quietNote: '原地踏步时脚尖先着地，轻落轻起。'
    },
    outdoor: {
      id: 'outdoor',
      name: '户外 / 球类 / 徒步',
      target: '45–60 分钟',
      demo: 'brisk-walk',
      cues: [
        '球类、徒步、快走、骑车任选；强度 RPE 5–6，不冲刺。',
        '第 4 周起可把其中一次换成间歇：热身 5 分钟 + 6 组快 1 分钟 / 慢 1 分钟。',
        '结束后补水和拉伸，不要立刻坐下不动。'
      ],
      mistakes: [
        '把“活动”打成比赛 → 恢复不过来，影响下一周。',
        '不热身直接打对抗 → 崴脚和拉伤风险高。',
        '晚上太晚做高强度 → 影响入睡。'
      ],
      quietNote: '户外活动，不扰楼下。'
    }
  };

  const takeout = [
    { name: '麻辣烫', lines: ['清汤、多菜；豆腐、鸡蛋、牛肉、虾', '少丸子少面，主食一拳；不喝汤底'] },
    { name: '盖浇饭', lines: ['菜肉分开，酱汁少淋', '加青菜或卤蛋，米饭一拳'] },
    { name: '面馆', lines: ['加牛肉或鸡蛋 + 青菜', '面减半，不喝汤'] },
    { name: '快餐', lines: ['鸡腿去皮 + 蒸蛋 + 两份菜', '米饭一拳，不喝甜饮'] }
  ];

  const menuDays = [
    {
      day: '第 1 天',
      items: [
        { meal: '早', text: '鸡蛋 2 个 + 牛奶 250ml + 燕麦 50g + 香蕉 1 根' },
        { meal: '午', text: '杂粮饭 180g + 鸡胸肉 120g + 西兰花 200g + 胡萝卜 100g + 油 10g' },
        { meal: '加', text: '无糖酸奶 150g + 原味坚果 10g' },
        { meal: '晚', text: '杂粮饭 120g + 鱼 150g（或北豆腐 200g）+ 青菜 250g + 油 10g' }
      ]
    },
    {
      day: '第 2 天',
      items: [
        { meal: '早', text: '全麦面包 2 片 + 鸡蛋 2 个 + 牛奶 250ml + 圣女果 100g' },
        { meal: '午', text: '杂粮饭 120g + 土豆 100g + 瘦牛肉 100g + 青椒 150g + 油 10g（土豆算主食）' },
        { meal: '加', text: '无糖酸奶 150g + 苹果 1 个' },
        { meal: '晚', text: '米饭 120g + 北豆腐 200g + 菠菜 250g + 油 10g' }
      ]
    },
    {
      day: '第 3 天',
      items: [
        { meal: '早', text: '燕麦 50g + 牛奶 250ml + 鸡蛋 2 个 + 香蕉 1 根' },
        { meal: '午', text: '杂粮饭 180g + 虾仁 150g + 西葫芦 200g + 胡萝卜 100g + 油 10g' },
        { meal: '加', text: '无糖酸奶 150g + 坚果 10g' },
        { meal: '晚', text: '红薯 180g + 去皮鸡腿肉 150g + 西兰花 200g + 油 10g' }
      ]
    }
  ];

  const quickProtein = [
    { label: '鸡蛋', grams: 6 },
    { label: '牛奶', grams: 8 },
    { label: '酸奶', grams: 9 },
    { label: '肉/鱼', grams: 25 },
    { label: '豆腐', grams: 16 }
  ];

  window.HEALTH_DATA = {
    exercises,
    routineA,
    routineB,
    drills,
    cardio,
    takeout,
    menuDays,
    quickProtein,
    proteinFactor: 1.6
  };
})();
