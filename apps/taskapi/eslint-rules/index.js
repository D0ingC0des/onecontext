// Local ESLint plugin: machine-checkable project rules (see context/STYLE_GUIDE.md).
// Each rule id maps to a rule in the style guide, so the bench can count violations per rule.

const HTTP_METHODS = new Set(['get', 'post', 'put', 'patch', 'delete', 'all']);

/** R01: route handlers may only throw ApiError (or a helper that returns one). */
const r01 = {
  meta: { type: 'problem', messages: { raw: 'R01: throw ApiError (or notFound()), never a raw error. Errors leave the API as { code, message }.' } },
  create(context) {
    return {
      ThrowStatement(node) {
        const arg = node.argument;
        if (arg?.type === 'NewExpression' && arg.callee.type === 'Identifier' && arg.callee.name === 'ApiError') return;
        if (arg?.type === 'CallExpression' && arg.callee.type === 'Identifier' && /^(notFound|apiError)/.test(arg.callee.name)) return;
        context.report({ node, messageId: 'raw' });
      },
    };
  },
};

/** R02: request input (json, query, param) must go straight into a zod .parse(). */
const r02 = {
  meta: { type: 'problem', messages: { unvalidated: 'R02: validate c.req.{{what}}() with a zod schema .parse() at the boundary.' } },
  create(context) {
    const isParseArg = (node) => {
      let cur = node;
      if (cur.parent?.type === 'AwaitExpression') cur = cur.parent;
      const call = cur.parent;
      return call?.type === 'CallExpression' && call.arguments[0] === cur &&
        call.callee.type === 'MemberExpression' && ['parse', 'safeParse', 'parseAsync'].includes(call.callee.property.name);
    };
    return {
      CallExpression(node) {
        const c = node.callee;
        if (c.type !== 'MemberExpression' || c.object.type !== 'MemberExpression' || c.object.property.name !== 'req') return;
        const what = c.property.name;
        if (!['json', 'query', 'param', 'parseBody'].includes(what)) return;
        if (!isParseArg(node)) context.report({ node, messageId: 'unvalidated', data: { what } });
      },
    };
  },
};

/** R03: no physical DELETE in SQL; use soft delete (deleted_at). */
const r03 = {
  meta: { type: 'problem', messages: { hard: 'R03: no physical DELETE. Soft delete with "update ... set deleted_at = now()".' } },
  create(context) {
    const check = (node, text) => { if (/\bdelete\s+from\b/i.test(text)) context.report({ node, messageId: 'hard' }); };
    return {
      Literal(node) { if (typeof node.value === 'string') check(node, node.value); },
      TemplateLiteral(node) { check(node, node.quasis.map((q) => q.value.raw).join(' ')); },
    };
  },
};

/** R06: route paths are plural, kebab-case resources: /projects/:id/tasks */
const r06 = {
  meta: { type: 'problem', messages: { bad: 'R06: route segment "{{seg}}" must be a plural kebab-case resource (e.g. /due-tasks).' } },
  create(context) {
    return {
      CallExpression(node) {
        const c = node.callee;
        if (c.type !== 'MemberExpression' || !HTTP_METHODS.has(c.property.name)) return;
        const first = node.arguments[0];
        if (first?.type !== 'Literal' || typeof first.value !== 'string' || !first.value.startsWith('/')) return;
        for (const seg of first.value.split('/').filter(Boolean)) {
          if (seg.startsWith(':') || seg === 'health') continue;
          if (!/^[a-z]+(-[a-z]+)*s$/.test(seg)) context.report({ node: first, messageId: 'bad', data: { seg } });
        }
      },
    };
  },
};

export default { rules: { 'r01-error-format': r01, 'r02-validate-input': r02, 'r03-soft-delete': r03, 'r06-route-naming': r06 } };
