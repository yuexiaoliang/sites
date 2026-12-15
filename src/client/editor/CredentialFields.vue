<script setup lang="ts">
import { ui } from '../i18n.ts';
import type { AccountView } from '../state.ts';
defineProps<{ mode: AccountView }>();
</script>
<template>
  <label v-if="mode === 'setup'" class="field">
    <span>{{ ui.account.code }}</span>
    <input
      name="code"
      required
      autocomplete="one-time-code"
      autocapitalize="off"
      spellcheck="false"
    />
  </label>
  <label v-else class="field">
    <span>{{ mode === 'login' ? ui.account.adminPassword : ui.account.currentPassword }}</span>
    <input
      name="password"
      type="password"
      required
      maxlength="256"
      autocomplete="current-password"
    />
  </label>
  <template v-if="mode !== 'login'">
    <label class="field">
      <span>{{ ui.account.newPassword }}</span>
      <input
        name="newPassword"
        type="password"
        required
        minlength="12"
        maxlength="256"
        autocomplete="new-password"
        :placeholder="ui.account.passwordHintShort"
      />
    </label>
    <label class="field">
      <span>{{ ui.account.confirmPassword }}</span>
      <input
        name="repeat"
        type="password"
        required
        minlength="12"
        maxlength="256"
        autocomplete="new-password"
      />
    </label>
  </template>
</template>
