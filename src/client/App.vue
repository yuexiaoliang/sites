<script setup lang="ts">
import { computed, watchEffect } from 'vue';
import { state, total, visibleSections, collectionQuery } from './state.ts';
import { undo } from './collection.ts';
import { accountAction } from './actions.ts';
import { addLink, openDialog } from './editor/dialog.ts';
import { startSelection } from './board/selection.ts';
import { feedback, hideToast } from './ui/feedback.ts';
import AppIcon from './components/AppIcon.vue';
import ActionBar from './components/ActionBar.vue';
import SearchBar from './components/SearchBar.vue';
import BookmarkBoard from './components/BookmarkBoard.vue';
import EditorDialog from './editor/EditorDialog.vue';

const welcome = computed(
  () => state.ready && !state.admin && !state.data.sections.length && !collectionQuery(),
);
const account = computed(() => (state.admin ? 'logout' : state.needsSetup ? 'setup' : 'login'));
const count = computed(() =>
  collectionQuery()
    ? `${visibleSections.value.reduce((sum, s) => sum + s.links.length, 0)} / ${total()}`
    : total(),
);
watchEffect(() => {
  document.body.classList.toggle('is-admin', state.admin);
  document.body.classList.toggle('has-selection', state.selecting);
});
</script>
<template>
  <div class="page">
    <header class="masthead">
      <div class="masthead__row">
        <div class="masthead__brand">
          <span class="masthead__logo" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <circle cx="12" cy="12" r="9" />
              <path d="M15.5 8.5l-2 5-5 2 2-5z" fill="currentColor" stroke="none" />
            </svg>
          </span>
          <div class="masthead__text">
            <h1 class="masthead__title">网址导航</h1>

            <p class="masthead__subtitle">
              {{
                state.admin
                  ? '管理全部收藏'
                  : state.needsSetup
                    ? '私人收藏，随手归档。'
                    : '浏览公开收藏'
              }}
            </p>
          </div>
        </div>
        <div class="masthead__account">
          <div class="masthead__actions" :hidden="!state.admin">
            <button
              class="btn btn--ghost"
              type="button"
              data-action="undo"
              id="btn-undo"
              :disabled="!state.history.length"
              @click="undo"
            >
              撤销
            </button>
            <button
              class="btn btn--ghost"
              type="button"
              data-action="select"
              @click="startSelection()"
            >
              多选
            </button>
            <button
              class="btn btn--ghost"
              type="button"
              data-action="add-section"
              @click="openDialog({ type: 'section' })"
            >
              + 板块
            </button>
            <button
              class="btn btn--primary"
              type="button"
              data-action="add-link"
              @click="addLink()"
            >
              + 添加链接
            </button>
          </div>
          <button
            class="btn"
            id="account-action"
            type="button"
            :data-action="account"
            :hidden="!state.ready || welcome"
            @click="accountAction(account)"
          >
            {{ state.admin ? '退出登录' : state.needsSetup ? '设置密码' : '编辑' }}
          </button>
        </div>
      </div>
      <SearchBar />
    </header>
    <BookmarkBoard :welcome="welcome" />
    <section id="welcome" class="welcome" :hidden="!welcome">
      <span class="welcome__icon" aria-hidden="true"><AppIcon name="lock" /></span>
      <h2>{{ state.needsSetup ? '设置管理员密码' : '暂无公开收藏' }}</h2>
      <p>
        {{
          state.needsSetup
            ? '已有收藏默认私密。设置密码后，你可以选择公开哪些板块。'
            : '管理员登录后可以查看和整理全部收藏。'
        }}
      </p>
      <button
        type="button"
        class="btn btn--primary"
        :data-action="account"
        @click="accountAction(account)"
      >
        {{ state.needsSetup ? '设置密码' : '管理员登录' }}
      </button>
    </section>
    <footer class="colophon" :hidden="welcome">
      <p>
        <span id="count">{{ count }}</span> 个链接
        <span id="save-state" :data-phase="feedback.phase">{{ feedback.status }}</span>
        <button
          type="button"
          class="btn btn--text"
          data-action="password"
          :hidden="!state.admin"
          @click="accountAction('password')"
        >
          修改密码
        </button>
      </p>
    </footer>
  </div>
  <ActionBar />
  <div class="live-region" id="live" role="status" aria-live="polite">
    {{ feedback.announcement }}
  </div>
  <div class="toast" id="toast" :hidden="!feedback.toast">
    <span id="toast-message">{{ feedback.toast }}</span>
    <button
      class="btn btn--text"
      type="button"
      data-action="undo"
      id="toast-undo"
      :hidden="!state.history.length"
      @click="undo"
    >
      撤销
    </button>
    <button
      class="icon-btn"
      type="button"
      data-action="dismiss-toast"
      aria-label="关闭提示"
      @click="hideToast"
    >
      ×
    </button>
  </div>
  <div class="drag-label" id="drag-label" hidden></div>
  <div class="editor" id="editor" :hidden="!state.dialog">
    <EditorDialog v-if="state.dialog" :key="state.dialog.type" :view="state.dialog" />
  </div>
</template>
