<script setup lang="ts">
import { ref, computed } from 'vue';
import { state, locate, engines, type EditView } from '../state.ts';
import { openDialog } from './dialog.ts';
import { buildUrl } from '../../shared/search.ts';
import { stepSection } from '../board/move.ts';

const { view } = defineProps<{ view: EditView }>();
const found = view.type === 'link' && view.id ? locate(view.id) : null;
const section =
  view.type === 'section' ? state.data.sections.find((item) => item.id === view.id) : null;
const engine = view.type === 'engine' ? engines().find((item) => item.id === view.id) : null;
const name = ref(section?.name ?? engine?.name ?? found?.link.name ?? '');
const url = ref(engine?.url ?? found?.link.url ?? '');
const description = ref(found?.link.desc ?? '');
const isPrivate = ref(section?.private ?? true);
const index = computed(() => (section ? state.data.sections.indexOf(section) : -1));
const destination = ref(
  view.type === 'link' ? (view.sectionId ?? found?.section.id ?? state.data.sections[0]?.id) : '',
);
const preview = computed(() => {
  try {
    return buildUrl({ name: name.value || '预览', url: url.value }, '设计灵感');
  } catch {
    return '填写包含 {query} 的搜索网址后，这里会显示预览。';
  }
});
</script>
<template>
  <button
    v-if="view.type === 'engine'"
    type="button"
    class="btn btn--text engine-back"
    data-action="manage-engines"
    @click="openDialog({ type: 'engines' })"
  >
    ‹ 返回搜索引擎
  </button>
  <label class="field">
    <span>{{ view.type === 'section' ? '板块名称' : '名称' }}</span>
    <input
      v-model="name"
      name="name"
      required
      :maxlength="view.type === 'engine' ? 80 : 120"
      autocomplete="off"
      :placeholder="
        view.type === 'section'
          ? '例如：设计灵感'
          : view.type === 'engine'
            ? '例如：哔哩哔哩'
            : '给链接起个名字'
      "
    />
  </label>
  <template v-if="view.type === 'link'">
    <label class="field"
      ><span>网址</span
      ><input
        v-model="url"
        name="url"
        required
        inputmode="url"
        autocapitalize="off"
        spellcheck="false"
        placeholder="https://example.com"
    /></label>
    <label class="field"
      ><span>所属板块</span>
      <select v-model="destination" name="section">
        <option v-for="item in state.data.sections" :key="item.id" :value="item.id">
          {{ item.name }} · {{ item.private ? '私密' : '公开' }}
        </option>
      </select>
    </label>
    <label class="field"
      ><span>备注 <small>可选</small></span
      ><textarea v-model="description" name="desc" rows="3" placeholder="记下它的用途"></textarea>
    </label>
  </template>
  <template v-else-if="view.type === 'section'">
    <label class="privacy-option"
      ><input v-model="isPrivate" type="checkbox" name="private" value="on" />
      <span
        ><strong>私密板块</strong
        ><small>仅管理员可见。取消勾选并保存后，板块内的链接和备注将对所有访客公开。</small></span
      >
    </label>
    <div v-if="section" class="section-order">
      <span>板块顺序</span>
      <button
        type="button"
        class="btn"
        data-action="section-up"
        :disabled="index === 0"
        @click="stepSection(-1)"
      >
        ↑ 上移
      </button>
      <button
        type="button"
        class="btn"
        data-action="section-down"
        :disabled="index === state.data.sections.length - 1"
        @click="stepSection(1)"
      >
        ↓ 下移
      </button>
    </div>
  </template>
  <template v-else>
    <label class="field"
      ><span>搜索网址</span
      ><textarea
        v-model="url"
        name="url"
        rows="3"
        required
        inputmode="url"
        autocapitalize="off"
        spellcheck="false"
        placeholder="https://search.bilibili.com/all?keyword={query}"
      ></textarea>
    </label>
    <p class="engine-help">用 <code>{query}</code> 标记搜索词，会自动处理中文、空格和特殊字符。</p>
    <div class="engine-preview">
      <span>预览 · 搜索「设计灵感」</span><output id="engine-preview">{{ preview }}</output>
    </div>
    <p v-if="engine && engines().length < 2" class="engine-help">至少保留一个搜索引擎。</p>
  </template>
</template>
