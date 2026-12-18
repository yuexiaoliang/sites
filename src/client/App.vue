<script setup lang="ts">
import { ui } from './i18n.ts';
import LanguagePicker from './components/LanguagePicker.vue';
import { computed, watchEffect } from 'vue';
import { state, total, visibleSections, collectionQuery } from './state.ts';
import { undo } from './collection.ts';
import { accountAction } from './actions.ts';
import { addArticle, addLink, openDialog } from './editor/dialog.ts';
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
            <h1 class="masthead__title">{{ ui.site.title }}</h1>

            <p class="masthead__subtitle">
              {{ state.admin ? ui.site.admin : state.needsSetup ? ui.site.setup : ui.site.guest }}
            </p>
          </div>
        </div>
        <div class="masthead__account">
          <LanguagePicker />
          <div class="masthead__actions" :hidden="!state.admin">
            <button
              class="btn btn--ghost"
              type="button"
              data-action="undo"
              id="btn-undo"
              :disabled="!state.history.length"
              @click="undo"
            >
              {{ ui.common.undo }}
            </button>
            <button
              class="btn btn--ghost"
              type="button"
              data-action="select"
              @click="startSelection()"
            >
              {{ ui.common.select }}
            </button>
            <button
              class="btn btn--ghost"
              type="button"
              data-action="add-section"
              @click="openDialog({ type: 'section' })"
            >
              {{ ui.board.addSection }}
            </button>
            <button
              class="btn btn--ghost"
              type="button"
              data-action="add-article"
              @click="addArticle"
            >
              <AppIcon name="book" /> {{ ui.editor.addArticle }}
            </button>
            <button
              class="btn btn--primary"
              type="button"
              data-action="add-link"
              @click="addLink()"
            >
              {{ ui.board.addLink }}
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
            {{
              state.admin
                ? ui.account.signOut
                : state.needsSetup
                  ? ui.account.setup
                  : ui.common.edit
            }}
          </button>
        </div>
      </div>
      <SearchBar />
    </header>
    <BookmarkBoard :welcome="welcome" />
    <section id="welcome" class="welcome" :hidden="!welcome">
      <span class="welcome__icon" aria-hidden="true"><AppIcon name="lock" /></span>
      <h2>{{ state.needsSetup ? ui.account.adminSetup : ui.site.welcome }}</h2>
      <p>
        {{ state.needsSetup ? ui.site.firstRun : ui.site.welcomeHint }}
      </p>
      <button
        type="button"
        class="btn btn--primary"
        :data-action="account"
        @click="accountAction(account)"
      >
        {{ state.needsSetup ? ui.account.setup : ui.account.adminSignIn }}
      </button>
    </section>
    <footer class="colophon" :hidden="welcome">
      <p>
        <span id="count">{{ count }}</span> {{ ui.common.linkUnit(total()) }}
        <span id="save-state" :data-phase="feedback.phase">{{ ui.status[feedback.status] }}</span>
        <button
          type="button"
          class="btn btn--text"
          data-action="password"
          :hidden="!state.admin"
          @click="accountAction('password')"
        >
          {{ ui.account.password }}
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
      {{ ui.common.undo }}
    </button>
    <button
      class="icon-btn"
      type="button"
      data-action="dismiss-toast"
      :aria-label="ui.common.dismiss"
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
