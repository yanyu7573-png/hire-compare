import { Document, Packer, Paragraph, TextRun, HeadingLevel, AlignmentType } from 'docx';
import fs from 'fs';
import path from 'path';

const resumes = [
  {
    filename: '张伟_高级前端工程师.docx',
    name: '张伟',
    phone: '138-1234-5678',
    email: 'zhangwei@example.com',
    location: '北京',
    summary: '8年前端开发经验，曾在阿里巴巴和美团担任高级前端工程师，主导过多个千万级DAU产品的前端架构设计。精通React生态，有丰富的性能优化和团队管理经验。',
    education: [
      { school: '北京大学', degree: '硕士', major: '计算机科学与技术', year: '2014-2017' },
      { school: '武汉大学', degree: '本科', major: '软件工程', year: '2010-2014' },
    ],
    experience: [
      {
        company: '美团', title: '高级前端工程师/前端组长', period: '2020.06 - 至今',
        items: [
          '主导美团外卖商家端前端架构从Vue2迁移至React18+TypeScript，性能提升40%',
          '搭建前端监控平台，覆盖错误监控、性能采集、用户行为分析',
          '带领5人前端团队，制定代码规范和CR流程，团队代码质量评分提升30%',
          '推动微前端架构落地，实现多团队并行开发',
        ],
      },
      {
        company: '阿里巴巴', title: '前端工程师', period: '2017.07 - 2020.05',
        items: [
          '负责淘宝营销活动页面开发，双11活动页QPS峰值达50万',
          '开发并维护内部组件库(30+组件)，被5个业务线采用',
          '参与Weex跨端方案落地，实现一套代码多端运行',
        ],
      },
    ],
    skills: ['React', 'TypeScript', 'Next.js', 'Vue.js', 'Webpack', 'Vite', 'Node.js', 'GraphQL', '微前端', 'Docker', 'CI/CD', 'Figma'],
    projects: [
      { name: '商家端中后台系统', desc: '基于React18+Ant Design Pro，服务10万+商家日常运营管理' },
      { name: '前端监控SDK', desc: '自研轻量级前端监控方案，支持错误捕获、性能采集、PV/UV统计' },
    ],
    certs: ['AWS Solutions Architect Associate'],
    languages: ['中文（母语）', '英语（CET-6 580分，可流畅阅读技术文档）'],
    salary: '50K-60K/月',
  },
  {
    filename: '李思琪_前端开发工程师.docx',
    name: '李思琪',
    phone: '139-8765-4321',
    email: 'lisiqi@example.com',
    location: '上海',
    summary: '5年前端开发经验，专注于React和TypeScript技术栈。在快手负责直播相关业务前端开发，有丰富的音视频和实时通信开发经验。热爱开源，GitHub有2k+ stars项目。',
    education: [
      { school: '上海交通大学', degree: '本科', major: '计算机科学与技术', year: '2015-2019' },
    ],
    experience: [
      {
        company: '快手', title: '前端开发工程师', period: '2021.03 - 至今',
        items: [
          '负责快手直播间互动功能前端开发，日活用户超3000万',
          '基于WebRTC实现低延迟连麦功能，端到端延迟控制在200ms以内',
          '优化首屏加载性能，TTI从3.2s降至1.5s',
          '开发直播间礼物动效引擎，支持Lottie和自定义粒子特效',
        ],
      },
      {
        company: '字节跳动（实习转正）', title: '前端开发工程师', period: '2019.07 - 2021.02',
        items: [
          '参与抖音创作者服务平台开发，服务千万级创作者',
          '使用Vue3+Composition API重构旧模块，代码量减少35%',
          '负责搭建团队脚手架工具，提升项目初始化效率',
        ],
      },
    ],
    skills: ['React', 'Vue3', 'TypeScript', 'WebRTC', 'Canvas', 'WebGL', 'Vite', 'Tailwind CSS', 'Node.js', 'Rust(学习中)'],
    projects: [
      { name: 'react-live-kit（开源）', desc: '基于React的直播间UI组件库，GitHub 2.3k stars' },
      { name: '实时弹幕引擎', desc: '高性能Canvas弹幕渲染引擎，支持10万条/分钟弹幕流畅渲染' },
    ],
    certs: [],
    languages: ['中文（母语）', '英语（雅思6.5）', '日语（N2）'],
    salary: '40K-50K/月',
  },
  {
    filename: '王浩然_全栈工程师.docx',
    name: '王浩然',
    phone: '136-5555-8888',
    email: 'wanghaoran@example.com',
    location: '杭州',
    summary: '6年全栈开发经验，前后端均有深入实践。曾在网易和创业公司担任技术负责人，擅长从0到1搭建产品技术架构。对前端工程化、Node.js服务端开发有丰富经验。',
    education: [
      { school: '浙江大学', degree: '硕士', major: '软件工程', year: '2016-2018' },
      { school: '电子科技大学', degree: '本科', major: '信息工程', year: '2012-2016' },
    ],
    experience: [
      {
        company: '某AI创业公司', title: '技术合伙人/前端负责人', period: '2022.01 - 至今',
        items: [
          '作为技术合伙人从0到1搭建AI写作助手产品，半年内获10万注册用户',
          '设计并实现基于Next.js的SSR架构，SEO流量占比达60%',
          '集成OpenAI/Claude API，实现流式输出和多轮对话',
          '搭建基于Stripe的订阅支付系统，月营收突破50万',
        ],
      },
      {
        company: '网易', title: '高级前端工程师', period: '2018.07 - 2021.12',
        items: [
          '负责网易云音乐歌单/播放器模块前端开发',
          '主导音乐播放器Web版重构，使用React+Redux架构',
          '开发Node.js BFF层，聚合多个后端微服务接口',
          '参与前端基础设施建设，维护公共npm包20+',
        ],
      },
    ],
    skills: ['React', 'Next.js', 'TypeScript', 'Node.js', 'Python', 'PostgreSQL', 'Redis', 'Docker', 'Kubernetes', 'AWS', 'Stripe', 'Tailwind CSS'],
    projects: [
      { name: 'AI写作助手', desc: '基于Next.js+Claude API的AI写作SaaS，支持多种写作场景' },
      { name: '云音乐Web播放器', desc: '网易云音乐Web端核心播放器模块，支持无损音质和歌词同步' },
    ],
    certs: ['AWS Solutions Architect Professional', 'PMP项目管理'],
    languages: ['中文（母语）', '英语（流利，有海外远程协作经验）'],
    salary: '55K-70K/月',
  },
  {
    filename: '陈雨萱_前端工程师.docx',
    name: '陈雨萱',
    phone: '137-2222-9999',
    email: 'chenyuxuan@example.com',
    location: '深圳',
    summary: '3年前端开发经验，专注于移动端H5和小程序开发。在腾讯微信事业部工作，对小程序生态有深入理解。学习能力强，对新技术保持热情。',
    education: [
      { school: '华南理工大学', degree: '本科', major: '数字媒体技术', year: '2018-2022' },
    ],
    experience: [
      {
        company: '腾讯', title: '前端开发工程师', period: '2022.07 - 至今',
        items: [
          '负责微信小程序电商模板开发，被3000+商家采用',
          '使用Taro框架实现一套代码同时编译微信/支付宝/抖音小程序',
          '优化小程序包体积，主包从2.5MB压缩至1.2MB',
          '参与微信小程序底层框架性能优化项目',
        ],
      },
    ],
    skills: ['Vue.js', 'React', 'TypeScript', '微信小程序', 'Taro', 'uni-app', 'Sass', 'Webpack', 'Git'],
    projects: [
      { name: '电商小程序模板', desc: '通用型电商小程序解决方案，支持商品展示、购物车、支付等完整流程' },
      { name: '小程序性能监控插件', desc: '自研小程序性能数据采集插件，监控FPS、内存、网络等指标' },
    ],
    certs: [],
    languages: ['中文（母语）', '英语（CET-4）'],
    salary: '25K-35K/月',
  },
];

function buildDoc(r) {
  const children = [];

  // Name
  children.push(new Paragraph({ children: [new TextRun({ text: r.name, bold: true, size: 36, font: 'Arial' })], alignment: AlignmentType.CENTER, spacing: { after: 100 } }));

  // Contact
  children.push(new Paragraph({ children: [new TextRun({ text: `${r.phone} | ${r.email} | ${r.location}`, size: 20, color: '666666', font: 'Arial' })], alignment: AlignmentType.CENTER, spacing: { after: 200 } }));

  // Summary
  children.push(new Paragraph({ text: '个人简介', heading: HeadingLevel.HEADING_2, spacing: { before: 200, after: 100 } }));
  children.push(new Paragraph({ children: [new TextRun({ text: r.summary, size: 21, font: 'Arial' })], spacing: { after: 200 } }));

  // Education
  children.push(new Paragraph({ text: '教育背景', heading: HeadingLevel.HEADING_2, spacing: { before: 200, after: 100 } }));
  for (const e of r.education) {
    children.push(new Paragraph({ children: [
      new TextRun({ text: `${e.school}`, bold: true, size: 22, font: 'Arial' }),
      new TextRun({ text: `  ${e.degree} · ${e.major}  (${e.year})`, size: 21, font: 'Arial' }),
    ], spacing: { after: 80 } }));
  }

  // Experience
  children.push(new Paragraph({ text: '工作经历', heading: HeadingLevel.HEADING_2, spacing: { before: 200, after: 100 } }));
  for (const exp of r.experience) {
    children.push(new Paragraph({ children: [
      new TextRun({ text: `${exp.company}`, bold: true, size: 22, font: 'Arial' }),
      new TextRun({ text: ` — ${exp.title}`, size: 21, font: 'Arial' }),
    ], spacing: { after: 40 } }));
    children.push(new Paragraph({ children: [new TextRun({ text: exp.period, size: 20, color: '888888', font: 'Arial' })], spacing: { after: 60 } }));
    for (const item of exp.items) {
      children.push(new Paragraph({ children: [new TextRun({ text: `• ${item}`, size: 21, font: 'Arial' })], spacing: { after: 40 } }));
    }
    children.push(new Paragraph({ spacing: { after: 100 } }));
  }

  // Skills
  children.push(new Paragraph({ text: '专业技能', heading: HeadingLevel.HEADING_2, spacing: { before: 200, after: 100 } }));
  children.push(new Paragraph({ children: [new TextRun({ text: r.skills.join(' / '), size: 21, font: 'Arial' })], spacing: { after: 200 } }));

  // Projects
  children.push(new Paragraph({ text: '项目经历', heading: HeadingLevel.HEADING_2, spacing: { before: 200, after: 100 } }));
  for (const p of r.projects) {
    children.push(new Paragraph({ children: [
      new TextRun({ text: p.name, bold: true, size: 22, font: 'Arial' }),
      new TextRun({ text: `：${p.desc}`, size: 21, font: 'Arial' }),
    ], spacing: { after: 80 } }));
  }

  // Certs
  if (r.certs.length > 0) {
    children.push(new Paragraph({ text: '证书资质', heading: HeadingLevel.HEADING_2, spacing: { before: 200, after: 100 } }));
    for (const c of r.certs) {
      children.push(new Paragraph({ children: [new TextRun({ text: `• ${c}`, size: 21, font: 'Arial' })], spacing: { after: 40 } }));
    }
  }

  // Languages
  children.push(new Paragraph({ text: '语言能力', heading: HeadingLevel.HEADING_2, spacing: { before: 200, after: 100 } }));
  children.push(new Paragraph({ children: [new TextRun({ text: r.languages.join(' | '), size: 21, font: 'Arial' })], spacing: { after: 200 } }));

  // Salary
  children.push(new Paragraph({ text: '期望薪资', heading: HeadingLevel.HEADING_2, spacing: { before: 200, after: 100 } }));
  children.push(new Paragraph({ children: [new TextRun({ text: r.salary, size: 21, font: 'Arial' })], spacing: { after: 200 } }));

  return new Document({ sections: [{ children }] });
}

async function main() {
  const desktop = path.join('/Users/yanyu1919/Desktop');
  for (const r of resumes) {
    const doc = buildDoc(r);
    const buffer = await Packer.toBuffer(doc);
    const filepath = path.join(desktop, r.filename);
    fs.writeFileSync(filepath, buffer);
    console.log(`Created: ${filepath}`);
  }
  console.log('Done! 4 resumes generated.');
}

main();
