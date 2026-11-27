export const FONT_SECTIONS = [
  ['summary', '简介与研究方向'], ['education', '教育经历'], ['experience', '工作经历'],
  ['research', '科研成果'], ['projects', '项目经验'], ['skills', '专业技能'],
  ['awards', '荣誉奖项与证书'], ['extras', '其他经历'],
];
export const BODY_SIZES = ['8', '8.5', '9', '9.5', '10', '10.5', '11', '11.5', '12', '13', '14'];
export const TITLE_SIZES = ['9', '10', '11', '12', '13', '14', '15', '16', '18'];
export const SECTION_ALIASES = {
  summary: /个人简介|个人介绍|简介与研究方向|研究方向|研究兴趣|summary|profile|research interests/i,
  education: /教育经历|教育背景|education/i,
  experience: /工作经历|工作经验|工作背景|work experience|employment/i,
  research: /科研成果|论文成果|学术成果|publications|research/i,
  projects: /项目经验|项目经历|projects/i,
  skills: /专业技能|技术技能|skills/i,
  awards: /荣誉奖项|获奖经历|证书|awards|honors|certificates/i,
  extras: /其他经历|其他经验|other experience/i,
};
export function normalizeLayout(raw = {}) {
  const layout = { fontSize: '9.5', lineHeight: '1.8', margin: '15', accent: '#4870ad', nameSize: '25', contactSize: '9.5', compactHeader: true, compactProjects: true, sectionSizes: {} };
  for (const [key, choices] of [['fontSize', BODY_SIZES], ['lineHeight', ['1.5', '1.6', '1.8', '2']], ['margin', ['10', '15', '20']], ['nameSize', ['18', '20', '22', '24', '25', '26', '28', '30', '32']], ['contactSize', BODY_SIZES]]) {
    if (choices.includes(raw[key])) layout[key] = raw[key];
  }
  if (/^#[\da-f]{6}$/i.test(raw.accent)) layout.accent = raw.accent;
  for (const key of ['compactHeader', 'compactProjects']) layout[key] = raw[key] !== false;
  for (const [id] of FONT_SECTIONS) {
    const sizes = raw.sectionSizes?.[id] || {};
    layout.sectionSizes[id] = Object.fromEntries(['body', 'heading', 'entry'].map((key) => [key, (key === 'body' ? BODY_SIZES : TITLE_SIZES).includes(sizes[key]) ? sizes[key] : '']));
  }
  return layout;
}
