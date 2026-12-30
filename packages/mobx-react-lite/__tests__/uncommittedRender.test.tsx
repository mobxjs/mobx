import { act, render } from "@testing-library/react"
import { getObserverTree, observable, onBecomeUnobserved, runInAction } from "mobx"
import * as React from "react"
import { observer } from "../src"

const countObservers = (thing: any) => getObserverTree(thing).observers?.length ?? 0

// <Item> shows the box at `index`. Showing the second box suspends until `resolve` is called.
function setup(wrapper?: React.ComponentType<any>) {
    const boxes = [observable.box("a1"), observable.box("b1")]
    let resolve!: () => void
    let isReady = false
    const promise = new Promise<void>(r => {
        resolve = () => {
            isReady = true
            r()
        }
    })
    let setIndex!: (index: number) => void

    const Item = observer(({ index }: { index: number }) => <>{boxes[index].get()}</>)
    const Suspender = ({ index }: { index: number }) => {
        if (index === 1 && !isReady) {
            throw promise
        }
        return null
    }
    function App() {
        const [index, set] = React.useState(0)
        setIndex = set
        return (
            <React.Suspense fallback="loading">
                <Item index={index} />
                <Suspender index={index} />
            </React.Suspense>
        )
    }

    const { container, unmount } = render(<App />, { wrapper })
    return {
        boxes,
        container,
        unmount,
        setBox: (index: number, value: string) =>
            act(async () => runInAction(() => boxes[index].set(value))),
        startTransition: (index: number) =>
            act(async () => React.startTransition(() => setIndex(index))),
        resolve: () => act(async () => resolve())
    }
}

describe.each([
    ["default", undefined],
    ["StrictMode", React.StrictMode as any]
])("render that is not committed (%s)", (_, wrapper) => {
    test("visible output keeps updating while a transition is suspended", async () => {
        const { boxes, container, setBox, startTransition, resolve } = setup(wrapper)
        await startTransition(1)
        expect(container.textContent).toBe("a1")

        await setBox(0, "a2")
        expect(container.textContent).toBe("a2")
        await setBox(0, "a3")
        expect(container.textContent).toBe("a3")

        await setBox(1, "b2")
        await resolve()
        expect(container.textContent).toBe("b2")
        await setBox(1, "b3")
        expect(container.textContent).toBe("b3")

        // only the committed render is subscribed
        expect(countObservers(boxes[0])).toBe(0)
        expect(countObservers(boxes[1])).toBe(1)
    })

    test("visible output keeps updating after a transition is abandoned", async () => {
        const { boxes, container, setBox, startTransition } = setup(wrapper)
        await startTransition(1)
        await startTransition(0)

        await setBox(0, "a2")
        expect(container.textContent).toBe("a2")
        expect(countObservers(boxes[0])).toBe(1)
        expect(countObservers(boxes[1])).toBe(0)
    })

    test("unmounting during a suspended transition disposes both subscriptions", async () => {
        const { boxes, unmount, startTransition } = setup(wrapper)
        await startTransition(1)
        expect(countObservers(boxes[0])).toBe(1)
        expect(countObservers(boxes[1])).toBe(1)

        unmount()
        expect(countObservers(boxes[0])).toBe(0)
        expect(countObservers(boxes[1])).toBe(0)
    })
})

test("a throwing onBecomeUnobserved listener does not keep the pending subscription", async () => {
    const { boxes, unmount, startTransition } = setup()
    await startTransition(1)
    onBecomeUnobserved(boxes[0], () => {
        throw new Error("listener")
    })

    expect(unmount).toThrow("listener")
    expect(countObservers(boxes[0])).toBe(0)
    expect(countObservers(boxes[1])).toBe(0)
})

test("observer that suspends in an abandoned transition keeps updating", async () => {
    const box = observable.box(1)
    const promise = new Promise<void>(() => {})
    let setSuspended!: (suspended: boolean) => void

    const Item = observer(({ suspended }: { suspended: boolean }) => {
        if (suspended) {
            throw promise
        }
        return <>{box.get()}</>
    })
    function App() {
        const [suspended, set] = React.useState(false)
        setSuspended = set
        return (
            <React.Suspense fallback="loading">
                <Item suspended={suspended} />
            </React.Suspense>
        )
    }

    const { container } = render(<App />)
    await act(async () => React.startTransition(() => setSuspended(true)))
    await act(async () => React.startTransition(() => setSuspended(false)))
    await act(async () => runInAction(() => box.set(2)))
    expect(container.textContent).toBe("2")
})
