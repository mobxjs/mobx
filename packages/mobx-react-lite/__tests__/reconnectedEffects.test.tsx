import { act, render } from "@testing-library/react"
import * as mobx from "mobx"
import * as React from "react"

import { observer } from "../src"

// React can disconnect and reconnect effects without rendering the component in between.
// StrictMode does it when a Suspense boundary reveals its content again.
function renderInSuspense() {
    const store = mobx.observable({ count: 0 })
    let pending: Promise<void> | null = null

    const Counter = observer(({ label }: { label: string }) => (
        <span>
            {label}
            {store.count}
        </span>
    ))
    const Suspender = () => {
        if (pending) {
            throw pending
        }
        return null
    }
    const App = ({ label }: { label: string }) => (
        <React.StrictMode>
            <React.Suspense fallback="loading">
                <Counter label={label} />
                <Suspender />
            </React.Suspense>
        </React.StrictMode>
    )

    const { container, rerender, unmount } = render(<App label="a" />)
    const rerenderWith = (label: string) => rerender(<App label={label} />)

    return {
        store,
        unmount,
        rerenderWith,
        text: () => container.querySelector("span")!.textContent,
        async hideAndReveal(label: string) {
            let resolve!: () => void
            pending = new Promise<void>(r => (resolve = r))
            rerenderWith(label)
            expect(container.textContent).toContain("loading")
            await act(async () => {
                pending = null
                resolve()
            })
            expect(container.textContent).not.toContain("loading")
        }
    }
}

test("observer keeps updating after its effects are reconnected", async () => {
    const { store, rerenderWith, hideAndReveal, text } = renderInSuspense()
    // A render that isn't caused by an observable change
    rerenderWith("b")

    await hideAndReveal("b")
    act(() => mobx.runInAction(() => store.count++))
    expect(text()).toBe("b1")

    await hideAndReveal("b")
    act(() => mobx.runInAction(() => store.count++))
    expect(text()).toBe("b2")
})

test("reconnected observer has one subscription, released on unmount", async () => {
    const { store, rerenderWith, hideAndReveal, unmount } = renderInSuspense()
    rerenderWith("b")

    await hideAndReveal("b")
    expect(mobx.getObserverTree(store, "count").observers).toHaveLength(1)

    unmount()
    expect(mobx.getObserverTree(store, "count").observers).toBeUndefined()
})
