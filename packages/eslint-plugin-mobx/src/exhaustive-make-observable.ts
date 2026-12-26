import type { Rule } from "eslint"

import { findAncestor, isMobxDecorator } from "./utils"

// TODO support this.foo = 5; in constructor
// TODO? report on field as well
function create(context) {
    const sourceCode = context.sourceCode
    const autofixAnnotation = context.options[0]?.autofixAnnotation ?? true

    function fieldToKey(field) {
        // TODO cache on field?
        const key = sourceCode.getText(field.key)
        return field.computed ? `[${key}]` : key
    }

    // The property name MobX sees at runtime: `foo`, `"foo"` and `["foo"]` are the same key.
    // Names are quoted so that a literal "[KEY]" doesn't match the text of a computed `[KEY]`.
    function fieldToName(field) {
        const { key } = field
        // `["__proto__"]` is a normal key, but `"__proto__": x` sets the prototype, so compare by text
        if (key.type === "Literal" && key.value !== "__proto__") {
            return JSON.stringify(String(key.value))
        }
        if (key.type === "Identifier" && !field.computed) return JSON.stringify(key.name)
        return fieldToKey(field)
    }

    return {
        'CallExpression[callee.name="makeObservable"]': makeObservable => {
            // Only interested about makeObservable(this, ...) in constructor or makeObservable({}, ...)
            // ClassDeclaration
            //   ClassBody
            //     MethodDefinition[kind="constructor"]
            //       FunctionExpression
            //         BlockStatement
            //           ExpressionStatement
            //             CallExpression[callee.name="makeObservable"]
            const [firstArg, secondArg] = makeObservable.arguments
            if (!firstArg) return
            // Replacing an annotation variable or call can discard explicit overrides.
            if (secondArg && secondArg.type !== "ObjectExpression") return
            let members
            if (firstArg.type === "ThisExpression") {
                const closestFunction = findAncestor(
                    makeObservable,
                    node =>
                        node.type === "FunctionExpression" || node.type === "FunctionDeclaration"
                )
                if (closestFunction?.parent?.kind !== "constructor") return
                members = closestFunction.parent.parent.parent.body.body
            } else if (firstArg.type === "ObjectExpression") {
                members = firstArg.properties
            } else {
                return
            }

            const annotationProps = secondArg?.properties || []
            const nonAnnotatedMembers: any[] = []
            members.forEach(member => {
                // Static blocks, index signatures and spread elements have no key
                if (!member.key) return
                // ES private members (#field) can't be annotated, not even with `false`
                if (member.key.type === "PrivateIdentifier") return
                if (member.static) return
                if (member.kind === "constructor") return
                if (member.decorators?.some(isMobxDecorator)) return
                if (
                    !annotationProps.some(
                        prop => prop.key && fieldToName(prop) === fieldToName(member)
                    )
                ) {
                    nonAnnotatedMembers.push(member)
                }
            })

            if (!secondArg && !nonAnnotatedMembers.length) {
                context.report({ node: makeObservable, messageId: "missingAnnotationsArg" })
            } else if (nonAnnotatedMembers.length) {
                // Map avoids reporting twice for setter+getter pair or actual duplicates
                const keysByName = new Map<string, string>()
                nonAnnotatedMembers.forEach(member => {
                    const name = fieldToName(member)
                    if (!keysByName.has(name)) keysByName.set(name, fieldToKey(member))
                })
                const keys = [...keysByName.values()]
                const keyList = keys.map(key => `\`${key}\``).join(", ")

                const fix = fixer => {
                    const annotationList =
                        keys.map(key => `${key}: ${autofixAnnotation}`).join(", ") + ","
                    if (!secondArg) {
                        // The argument's range excludes wrapping parentheses. Insert before
                        // the call's closing parenthesis or its trailing comma.
                        const last = sourceCode.getLastToken(makeObservable, 1)
                        const end = last.value === "," ? sourceCode.getTokenBefore(last) : last
                        return fixer.insertTextAfter(end, `, { ${annotationList} }`)
                    } else {
                        const openingBracket = sourceCode.getFirstToken(secondArg)
                        return fixer.insertTextAfter(openingBracket, ` ${annotationList} `)
                    }
                }

                context.report({
                    node: makeObservable,
                    messageId: "missingAnnotation",
                    data: { keyList },
                    fix
                })
            }
        }
    }
}

const rule: Rule.RuleModule = {
    meta: {
        type: "suggestion",
        fixable: "code",
        schema: [
            {
                type: "object",
                properties: {
                    autofixAnnotation: {
                        type: "boolean"
                    }
                },
                additionalProperties: false
            }
        ],
        docs: {
            description: "enforce all fields being listen in `makeObservable`",
            recommended: true
        },
        messages: {
            missingAnnotation:
                "Missing annotation for {{ keyList }}. To exclude a field, use `false` as annotation.",
            missingAnnotationsArg:
                "`makeObservable` requires annotations. Decorated members don't need it, so the call can be removed."
        }
    },
    create
}

export default rule
