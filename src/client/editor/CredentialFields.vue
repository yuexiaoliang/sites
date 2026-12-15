<script setup lang="ts">
import type { AccountView } from '../state.ts';
defineProps<{ mode: AccountView }>();
</script>
<template>
  <label v-if="mode === 'setup'" class="field">
    <span>一次性设置码</span>
    <input
      name="code"
      required
      autocomplete="one-time-code"
      autocapitalize="off"
      spellcheck="false"
    />
  </label>
  <label v-else class="field">
    <span>{{ mode === 'login' ? '管理员密码' : '当前密码' }}</span>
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
      <span>新密码</span>
      <input
        name="newPassword"
        type="password"
        required
        minlength="12"
        maxlength="256"
        autocomplete="new-password"
        placeholder="至少 12 个字符"
      />
    </label>
    <label class="field">
      <span>确认新密码</span>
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
