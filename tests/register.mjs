import { registerHooks } from 'node:module';

registerHooks({
    resolve(specifier, context, next) {
        const local = specifier.startsWith('.') && !/\.[a-z]+$/.test(specifier);
        return next(local ? `${specifier}.ts` : specifier, context);
    },
});
