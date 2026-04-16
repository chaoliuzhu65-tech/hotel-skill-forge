/**
 * 交互式问答模块
 * 最关键的问题：是否德胧旗下酒店（决定模板分流）
 */
const readline = require('readline');

function ask(rl, question, defaultValue = '') {
  return new Promise((resolve) => {
    const suffix = defaultValue ? ` [${defaultValue}]` : '';
    rl.question(`${question}${suffix}: `, (ans) => {
      resolve(ans.trim() || defaultValue);
    });
  });
}

function askYN(rl, question, defaultValue = 'n') {
  return new Promise((resolve) => {
    const suffix = defaultValue === 'y' ? '[Y/n]' : '[y/N]';
    rl.question(`${question} ${suffix}: `, (ans) => {
      const v = (ans.trim() || defaultValue).toLowerCase();
      resolve(v === 'y' || v === 'yes');
    });
  });
}

async function runInteractivePrompts() {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });

  try {
    console.log('━━━ Step 1/4: 酒店基础信息 ━━━');
    const nameZh = await ask(rl, '酒店中文全称');
    const nameEn = await ask(rl, '酒店英文名（可选）');
    const city = await ask(rl, '所在城市');
    const starLevel = await ask(rl, '星级（3/4/5/luxury）', '5');
    const slug = await ask(rl, 'Skill 标识符（英文小写，连字符分隔）',
      nameZh.replace(/[^\w\u4e00-\u9fa5]/g, '').toLowerCase().slice(0, 20) || 'new-hotel');

    console.log('\n━━━ Step 2/4: 品牌归属（关键分流问题） ━━━');
    console.log('说明：选 Y 会加载德胧专属模板（百达屋App出口 + AI项目章节）');
    console.log('     选 N 会加载通用模板（官网出口 + 中立数字化章节）\n');
    const isDelonix = await askYN(rl, '这家酒店是否属于德胧集团（开元/曼居/方外/观堂/百达屋等品牌）?', 'n');

    let brandName = '';
    let bookingFunnel = {};

    if (isDelonix) {
      brandName = await ask(rl, '德胧旗下具体品牌（开元名都 / 曼居 / 方外 / 观堂 / 其他）', '开元名都');
      bookingFunnel = {
        primary: '百达屋App',
        primaryUrl: 'https://www.betterwood.com',
        secondary: '百达屋会员小程序',
        cta: '推荐客人通过百达屋App完成订房，享受会员权益与AI秘书服务',
      };
      console.log('✓ 已锁定：所有订房引导统一出口至百达屋App');
    } else {
      const hotelGroup = await ask(rl, '酒店集团名称（如无请写「独立酒店」）', '独立酒店');
      const officialSite = await ask(rl, '官方网站URL', 'https://');
      const officialChannel = await ask(rl, '官方预订入口（小程序/公众号/App名称）', '官方微信公众号');
      brandName = hotelGroup;
      bookingFunnel = {
        primary: officialChannel,
        primaryUrl: officialSite,
        secondary: `${hotelGroup}官方电话`,
        cta: `推荐客人通过${officialChannel}或官网完成订房`,
      };
      console.log(`✓ 已锁定：所有订房引导出口至 ${officialChannel}`);
    }

    console.log('\n━━━ Step 3/4: 物理参数（有就填，没有就跳过） ━━━');
    const address = await ask(rl, '详细地址');
    const openYear = await ask(rl, '开业年份');
    const renovatedYear = await ask(rl, '最近装修年份');
    const totalFloors = await ask(rl, '总楼层');
    const totalArea = await ask(rl, '总建筑面积（㎡）');
    const roomCount = await ask(rl, '客房数');
    const restaurantCount = await ask(rl, '餐厅数');
    const meetingRoomCount = await ask(rl, '会议室数量');
    const phone = await ask(rl, '联系电话');

    console.log('\n━━━ Step 4/4: 特色标签（用逗号分隔多个） ━━━');
    const sellingPoints = await ask(rl, '核心卖点（例：温泉入户,海河景观,商务中心）');
    const targetAudience = await ask(rl, '目标客群（例：商务,会议,亲子,度假）');

    console.log('\n━━━ 信息采集完成 ━━━');
    return {
      // 标识
      nameZh, nameEn, slug,
      // 分流关键
      isDelonix, brandName, bookingFunnel,
      // 基础档案
      city, starLevel, address, openYear, renovatedYear,
      totalFloors, totalArea, roomCount, restaurantCount, meetingRoomCount, phone,
      // 标签
      sellingPoints: sellingPoints.split(/[,，]/).map((s) => s.trim()).filter(Boolean),
      targetAudience: targetAudience.split(/[,，]/).map((s) => s.trim()).filter(Boolean),
      // 元数据
      generatedAt: new Date().toISOString(),
    };
  } finally {
    rl.close();
  }
}

module.exports = { runInteractivePrompts };
