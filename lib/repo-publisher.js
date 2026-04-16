/**
 * 多仓库发布器
 *
 * 同一份 Skill 推到不同仓库时可能需要**内容变体**：
 *   - GitHub 公开版：去除内部运营数据、AI项目具体进展
 *   - 飞书内部版：完整内容
 *   - GitLab 企业版：完整内容
 *
 * 变体逻辑在 transformContentForTarget() 里集中处理。
 */
const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const TARGETS_CONFIG_PATH = path.join(__dirname, '..', 'config', 'repo-targets.json');

function loadTargetsConfig() {
  if (!fs.existsSync(TARGETS_CONFIG_PATH)) {
    throw new Error('缺少 config/repo-targets.json，请先配置推送目标');
  }
  return JSON.parse(fs.readFileSync(TARGETS_CONFIG_PATH, 'utf-8'));
}

async function publishToTargets(skillPath, targetNames) {
  const config = loadTargetsConfig();
  const meta = loadMeta(skillPath);
  const results = [];

  for (const targetName of targetNames) {
    const target = config.targets.find((t) => t.name === targetName);
    if (!target) {
      console.warn(`⚠️  未知目标: ${targetName}，跳过`);
      continue;
    }
    console.log(`\n📤 → ${targetName} (${target.type})`);
    try {
      const result = await publishToOne(skillPath, target, meta);
      results.push({ target: targetName, success: true, ...result });
      console.log(`   ✓ ${result.message}`);
    } catch (err) {
      console.error(`   ✗ Failed: ${err.message}`);
      results.push({ target: targetName, success: false, error: err.message });
    }
  }

  return results;
}

async function publishToOne(skillPath, target, meta) {
  // 1. 根据目标做内容变体
  const transformedDir = await transformContentForTarget(skillPath, target, meta);

  // 2. 按类型推送
  switch (target.type) {
    case 'git':
      return publishGit(transformedDir, target);
    case 'feishu-wiki':
      return publishFeishuWiki(transformedDir, target);
    case 'webhook':
      return publishWebhook(transformedDir, target);
    default:
      throw new Error(`Unsupported target type: ${target.type}`);
  }
}

/**
 * 内容变体转换
 * - 公开仓库：删除内部占位符、AI项目详情、运营数据
 * - 内部仓库：保持原样
 */
async function transformContentForTarget(skillPath, target, meta) {
  const visibility = target.visibility || 'internal';
  if (visibility === 'internal') return skillPath; // 内部版无需变体

  // 公开版：拷贝到临时目录后做删减
  const tmpDir = path.join('/tmp', `forge-publish-${Date.now()}`);
  fs.mkdirSync(tmpDir, { recursive: true });

  for (const file of fs.readdirSync(skillPath)) {
    const src = path.join(skillPath, file);
    const dst = path.join(tmpDir, file);
    if (fs.statSync(src).isFile()) {
      let content = fs.readFileSync(src, 'utf-8');
      if (file === 'SKILL.md') {
        content = redactInternalContent(content, meta);
      }
      fs.writeFileSync(dst, content, 'utf-8');
    }
  }
  return tmpDir;
}

/**
 * 删减内部敏感内容
 * 德胧模式下的 AI 项目章节详细内容、内部数据占位符等，公开版里替换为摘要
 */
function redactInternalContent(content, meta) {
  let result = content;

  // 1. 删除内部数据占位符段落
  result = result.replace(/\[内部数据\][\s\S]*?(?=\n##|\n---|\n\*)/g, '[该段内容仅在内部版本提供]\n\n');

  // 2. 德胧专属：AI 项目细节降级为摘要
  if (meta.brandMode === 'delonix') {
    result = result.replace(
      /## Part 3 · AI 落地项目[\s\S]*?(?=\n## Part 4)/,
      `## Part 3 · AI 落地项目\n\n> 本酒店参与德胧集团 AI Wormhole 项目。详细内容为内部资料，不在公开版本披露。\n\n`
    );
  }

  return result;
}

function publishGit(skillDir, target) {
  const repoUrl = target.url;
  const branch = target.branch || 'main';
  const subPath = target.subPath || '';

  const workDir = path.join('/tmp', `git-publish-${Date.now()}`);
  fs.mkdirSync(workDir, { recursive: true });

  try {
    execSync(`git clone --depth 1 --branch ${branch} ${repoUrl} ${workDir}`, { stdio: 'pipe' });
    const destDir = path.join(workDir, subPath, path.basename(skillDir));
    fs.mkdirSync(destDir, { recursive: true });
    execSync(`cp -r ${skillDir}/* ${destDir}/`);
    execSync(`cd ${workDir} && git add -A && git commit -m "Add/update skill: ${path.basename(skillDir)}" || true`);
    execSync(`cd ${workDir} && git push origin ${branch}`);
    return { message: `Pushed to ${repoUrl}` };
  } finally {
    execSync(`rm -rf ${workDir}`);
  }
}

async function publishFeishuWiki(skillDir, target) {
  // 飞书 Wiki API 推送（占位实现）
  // 实际需要调用 feishu-open-api / feishu-claude-bridge 的文档创建接口
  return {
    message: `[Mock] Would push to Feishu space ${target.spaceId} at node ${target.parentNodeId}`,
    note: '实现时请对接 feishu-claude-bridge.js 的 wiki 写入能力',
  };
}

async function publishWebhook(skillDir, target) {
  // 自定义 webhook 推送
  return {
    message: `[Mock] Would POST to ${target.url}`,
  };
}

function loadMeta(skillPath) {
  const metaPath = path.join(skillPath, '.forge-meta.json');
  if (fs.existsSync(metaPath)) {
    return JSON.parse(fs.readFileSync(metaPath, 'utf-8'));
  }
  return { brandMode: 'unknown' };
}

module.exports = { publishToTargets };
