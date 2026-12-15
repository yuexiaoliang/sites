import { state, locate, type Dialog } from '../state.ts';

export function editorCopy(view: Dialog) {
  switch (view.type) {
    case 'setup':
      return [
        '设置管理员密码',
        '从数据目录中的 setup-code.txt 复制一次性设置码。设置成功后文件会自动删除。',
      ];
    case 'login':
      return ['管理员登录', '登录后可查看私密板块并编辑收藏。此设备将保持登录 7 天。'];
    case 'password':
      return ['修改管理员密码', '密码更新后，其他设备需要重新登录。'];
    case 'engines':
      return ['搜索引擎', '所有访客都能使用这些搜索引擎并看到搜索网址。'];
    case 'engine':
      return [
        view.id ? '编辑搜索引擎' : '添加搜索引擎',
        '复制网站的搜索结果地址，把其中的搜索词替换成 {query}。',
      ];
    case 'link':
      return [view.id ? '编辑链接' : '添加链接', '修改详情，也可以直接更换所属板块。'];
    case 'section': {
      const current = state.data.sections.find((s) => s.id === view.id);
      return current
        ? ['编辑板块', `包含 ${current.links.length} 个链接`]
        : ['新建板块', '给同类收藏一个清晰的位置。'];
    }
    case 'actions': {
      const current = locate(view.id);
      return [current?.link.name, `当前板块 · ${current?.section.name}`];
    }
    case 'move':
      return [
        view.ids.length > 1 ? `移动 ${view.ids.length} 个链接` : '移动链接',
        '选择目标板块，链接将放在该板块末尾。',
      ];
  }
}
