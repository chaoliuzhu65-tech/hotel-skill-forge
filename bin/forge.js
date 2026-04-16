#!/usr/bin/env node
/**
 * Hotel Skill Forge CLI
 * Usage:
 *   node bin/forge.js create            # 交互式创建
 *   node bin/forge.js create --config my-hotel.json
 *   node bin/forge.js publish <path> --targets github,feishu
 *   node bin/forge.js validate <path>
 */

const path = require('path');
const fs = require('fs');
const { runInteractivePrompts } = require('../lib/prompt-runner');
const { generateSkill } = require('../lib/generator');
const { publishToTargets } = require('../lib/repo-publisher');
const { validateSkill } = require('../lib/validator');

const COMMANDS = {
  create: cmdCreate,
  publish: cmdPublish,
  validate: cmdValidate,
  help: cmdHelp,
};

async function main() {
  const [, , command, ...args] = process.argv;
  const cmd = COMMANDS[command] || cmdHelp;
  try {
    await cmd(args);
  } catch (err) {
    console.error('❌ Error:', err.message);
    process.exit(1);
  }
}

async function cmdCreate(args) {
  const configFlag = args.indexOf('--config');
  const pushFlag = args.indexOf('--push');

  let hotelConfig;
  if (configFlag >= 0 && args[configFlag + 1]) {
    // 非交互模式：从 JSON 加载
    const configPath = path.resolve(args[configFlag + 1]);
    hotelConfig = JSON.parse(fs.readFileSync(configPath, 'utf-8'));
    console.log(`📂 Loaded config from ${configPath}`);
  } else {
    // 交互模式：问答
    console.log('🏨 Hotel Skill Forge — Interactive Creator\n');
    hotelConfig = await runInteractivePrompts();
  }

  // 核心分流：德胧 vs 外部
  console.log(`\n🔀 Brand mode: ${hotelConfig.isDelonix ? 'Delonix (百达屋App出口)' : 'External (官网出口)'}`);

  // 生成 Skill
  const outputDir = path.resolve(process.cwd(), hotelConfig.slug);
  const result = await generateSkill(hotelConfig, outputDir);
  console.log(`\n✅ Skill generated at: ${result.outputDir}`);
  console.log(`   - SKILL.md (主文档)`);
  console.log(`   - questionnaire-answers.json (原始答卷)`);
  console.log(`   - FILLING-GUIDE.md (后续填空指引)`);

  // 可选推送
  if (pushFlag >= 0) {
    const targets = (args[pushFlag + 1] || '').split(',').filter(Boolean);
    if (targets.length > 0) {
      console.log(`\n📤 Publishing to: ${targets.join(', ')}`);
      await publishToTargets(result.outputDir, targets);
    }
  }

  console.log('\n🎉 Done. Next steps:');
  console.log(`   1. cd ${hotelConfig.slug}`);
  console.log(`   2. 填充 SKILL.md 中的 [占位符] 章节（飞书/内部数据）`);
  console.log(`   3. node ../bin/forge.js validate . 做质量自检`);
}

async function cmdPublish(args) {
  const skillPath = path.resolve(args[0] || '.');
  const targetsFlag = args.indexOf('--targets');
  const targets = targetsFlag >= 0 ? args[targetsFlag + 1].split(',') : ['github'];

  console.log(`📤 Publishing ${skillPath} → ${targets.join(', ')}`);
  await publishToTargets(skillPath, targets);
  console.log('✅ Publish complete');
}

async function cmdValidate(args) {
  const skillPath = path.resolve(args[0] || '.');
  console.log(`🔍 Validating ${skillPath}`);
  const report = await validateSkill(skillPath);

  console.log(`\n📊 Validation Report`);
  console.log(`   Completeness: ${report.completeness}%`);
  console.log(`   Placeholders remaining: ${report.placeholders}`);
  console.log(`   Info gaps: ${report.gaps.length}`);
  if (report.gaps.length > 0) {
    console.log('\n   Gaps to fill:');
    report.gaps.forEach((g) => console.log(`   - ${g}`));
  }
}

function cmdHelp() {
  console.log(`
Hotel Skill Forge — 酒店 AI Skill 生成器

Commands:
  create                            交互式创建新 Skill
  create --config <file.json>       从配置文件创建（非交互）
  create --push github,feishu       创建后立即推送到指定仓库
  publish <path> --targets <list>   推送现有 Skill 到仓库
  validate <path>                   检查 Skill 完整度
  help                              显示本帮助

Examples:
  node bin/forge.js create
  node bin/forge.js create --config examples/my-hotel.config.json
  node bin/forge.js publish ./my-hotel --targets github,feishu
  node bin/forge.js validate ./my-hotel
  `);
}

main();
