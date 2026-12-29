import * as fs from "fs"
import * as path from "path"
import * as ts from "typescript"

test("#4807 rename of a member includes its annotation key", () => {
    // TypeScript always passes `/`-separated paths to the host, also on Windows
    const fileName = path.resolve(__dirname, "__language-service-fixture__.ts").replace(/\\/g, "/")
    const source = `
import { makeObservable, makeAutoObservable, observable, computed, action } from "../../src/mobx"

class Store {
    value = 1
    get double() { return this.value * 2 }
    inc() { this.value++ }
    toString() { return "store" }
    constructor() {
        makeObservable(this, { value: observable, double: computed, inc: action })
    }
}

class Auto {
    count = 0
    constructor() {
        makeAutoObservable(this, { count: observable })
    }
}

export { Store, Auto }
`
    const options: ts.CompilerOptions = {
        target: ts.ScriptTarget.ES2020,
        module: ts.ModuleKind.ESNext,
        moduleResolution: ts.ModuleResolutionKind.Node10,
        lib: ["lib.esnext.d.ts"],
        strict: true,
        useDefineForClassFields: true,
        skipLibCheck: true,
        noEmit: true
    }
    const readFile = (f: string) =>
        f === fileName ? source : fs.existsSync(f) ? fs.readFileSync(f, "utf8") : undefined
    const service = ts.createLanguageService(
        {
            getScriptFileNames: () => [fileName],
            getScriptVersion: () => "1",
            getScriptSnapshot: f => {
                const text = readFile(f)
                return text === undefined ? undefined : ts.ScriptSnapshot.fromString(text)
            },
            getCurrentDirectory: () => __dirname,
            getCompilationSettings: () => options,
            getDefaultLibFileName: o => ts.getDefaultLibFilePath(o),
            fileExists: f => readFile(f) !== undefined,
            readFile,
            readDirectory: ts.sys.readDirectory,
            directoryExists: ts.sys.directoryExists,
            getDirectories: ts.sys.getDirectories
        },
        ts.createDocumentRegistry()
    )

    expect(
        service
            .getSemanticDiagnostics(fileName)
            .map(d => ts.flattenDiagnosticMessageText(d.messageText, "\n"))
    ).toEqual([])

    const annotationKeys = (locations: readonly { textSpan: ts.TextSpan }[] | undefined) =>
        (locations ?? [])
            .map(
                l =>
                    /^\w+: (observable|computed|action)\b/.exec(source.slice(l.textSpan.start))?.[0]
            )
            .filter(Boolean)

    for (const [declaration, annotation] of [
        ["value = 1", "value: observable"],
        ["double()", "double: computed"],
        ["inc()", "inc: action"],
        ["count = 0", "count: observable"]
    ]) {
        const position = source.indexOf(declaration)
        expect(
            annotationKeys(service.findRenameLocations(fileName, position, false, false))
        ).toEqual([annotation])
        expect(annotationKeys(service.getReferencesAtPosition(fileName, position))).toEqual([
            annotation
        ])
    }
}, 60_000)
