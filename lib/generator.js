/**
 * 核心生成器：将问卷答案 + 模板片段 → 合并为最终 SKILL.md
 *
 * 关键架构：
 *   1. 加载通用骨架（templates/common/SKILL.template.md）
 *   2. 根据 isDelonix 加载对应的品牌片段（templates/delonix/ 或 templates/external/）
 *   3. 占位符替换
 *   4. 写入输出目录
 */
const fs = require('fs');
const path = require('path');

const TEMPLATES_DIR = path.join(__dirname, '..', 'templates');

function loadTemplate(relPath) {
  return fs.readFileSync(path.join(TEMPLATES_DIR, relPath), 'utf-8');
}

/**
 * 占位符替换引擎
 * 支持 {{key}} 和 {{key|default}} 语法
 */
function render(template, data) {
  return template.replace(/\{\{([^}]+)\}\}/g, (match, expr) => {
    const [key, defaultVal] = expr.split('|').map((s) => s.trim());
    const value = getNested(data, key);
    if (value === undefined || value === null || value === '') {
      return defaultVal !== undefined ? defaultVal : `[待填充:${key}]`;
    }
    if (Array.isArray(value)) return value.join('、');
    return String(value);
  });
}

function getNested(obj, keyPath) {
  return keyPath.split('.').reduce((acc, k) => (acc ? acc[k] : undefined), obj);
}

/**
 * 根据品牌模式选择片段
 */
function selectBrandFragments(config) {
  if (config.isDelonix) {
    return {
      bookingFunnel: loadTemplate('delonix/booking-funnel.md'),
      aiProjectSection: loadTemplate('delonix/ai-project-section.md'),
      brandMode: 'delonix',
    };
  }
  return {
    bookingFunnel: loadTemplate('external/booking-funnel.md'),
    aiProjectSection: loadTemplate('external/ai-project-section.md'),
    brandMode: 'external',
  };
}

async function generateSkill(config, outputDir) {
  // 规范化日期显示（原始 ISO 保留在 questionnaire-answers.json，SKILL.md 里用短格式）
  const renderConfig = {
    ...config,
    generatedAt: (config.generatedAt || new Date().toISOString()).slice(0, 10)
  };

  // 1. 加载骨架 + 品牌片段
  const skeleton = loadTemplate('common/SKILL.template.md');
  const fragments = selectBrandFragments(config);

  // 2. 将片段注入骨架（必须在 render 之前，否则 {{...}} 占位符会被 render 吃掉）
  const methodologyEmbed = loadTemplate('common/METHODOLOGY-EMBED.md');
  let content = skeleton
    .replace('{{METHODOLOGY_PART_0}}', methodologyEmbed)
    .replace('{{BOOKING_FUNNEL_SECTION}}', fragments.bookingFunnel)
    .replace('{{AI_PROJECT_SECTION}}', fragments.aiProjectSection);

  // 3. 渲染所有剩余占位符（此时方法论片段里的 {{bookingFunnel.primary}} 也会被渲染）
  content = render(content, renderConfig);

  // 4. 生成附属填空指引
  const fillingGuide = render(loadTemplate('common/FILLING-GUIDE.template.md'), renderConfig);

  // 5. 写盘
  fs.mkdirSync(outputDir, { recursive: true });
  fs.writeFileSync(path.join(outputDir, 'SKILL.md'), content, 'utf-8');
  fs.writeFileSync(
    path.join(outputDir, 'questionnaire-answers.json'),
    JSON.stringify(config, null, 2),
    'utf-8'
  );
  fs.writeFileSync(path.join(outputDir, 'FILLING-GUIDE.md'), fillingGuide, 'utf-8');

  // 6. 生成元信息文件（记录品牌模式，供后续 publish 使用）
  fs.writeFileSync(
    path.join(outputDir, '.forge-meta.json'),
    JSON.stringify({
      generator: 'hotel-skill-forge',
      version: '1.0.0',
      brandMode: fragments.brandMode,
      isDelonix: config.isDelonix,
      generatedAt: config.generatedAt,
      slug: config.slug,
    }, null, 2),
    'utf-8'
  );

  return { outputDir, brandMode: fragments.brandMode };
}

module.exports = { generateSkill, render };
