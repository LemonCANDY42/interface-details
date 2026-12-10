import SwiftUI

@main
struct ResizeProbeApp: App {
    var body: some Scene {
        WindowGroup { ContentView() }
    }
}

struct Note: Identifiable, Hashable {
    let id: Int
    var title: String { "笔记 \(id)" }
}

/// A probe for windows that change size while the app runs (iPhone Duo postures, iPad multitasking).
/// The top bar shows what the app sees; the switches compare a layout driven by size class with one driven
/// by device idiom, and a list that keeps its scroll position across layout changes with one that doesn't.
struct ContentView: View {
    @Environment(\.horizontalSizeClass) private var horizontalSizeClass
    @State private var layoutByIdiom = false
    @State private var keepScrollPosition = true
    @State private var draft = ""
    @State private var selection: Note.ID? = 1
    @State private var scrolledID: Note.ID?
    private let notes = (1...80).map(Note.init)

    var body: some View {
        GeometryReader { proxy in
            let wide = layoutByIdiom
                // interface-details-ignore layout-by-window: the probe shows this mistake on purpose.
                ? UIDevice.current.userInterfaceIdiom == .pad
                : horizontalSizeClass == .regular
            VStack(spacing: 0) {
                statusBar(size: proxy.size, insets: proxy.safeAreaInsets, wide: wide, fold: foldDescription(proxy))
                Divider()
                if wide {
                    HStack(spacing: 0) {
                        list.frame(width: 300)
                        Divider()
                        detail
                    }
                } else {
                    list
                }
                Divider()
                composer
            }
            .overlay(alignment: .topLeading) { foldOverlay(proxy) }
        }
    }

    /// Draws the fold (the `.division` reserved region) so you can see what lands on it.
    @ViewBuilder private func foldOverlay(_ proxy: GeometryProxy) -> some View {
        if #available(iOS 27.1, *) {
            ForEach(proxy.reservedRegions(kind: .division, options: .includeInactive)) { region in
                Rectangle()
                    .fill(region.isActive ? Color.red.opacity(0.25) : Color.clear)
                    .border(Color.red.opacity(region.isActive ? 0.8 : 0.3))
                    .frame(width: max(region.frame.width, 1), height: max(region.frame.height, 1))
                    .offset(x: region.frame.minX, y: region.frame.minY)
                    .allowsHitTesting(false)
                    .accessibilityHidden(true)
            }
        }
    }

    private func foldDescription(_ proxy: GeometryProxy) -> String {
        if #available(iOS 27.1, *) {
            let regions = proxy.reservedRegions(kind: .division, options: .includeInactive)
            guard let fold = regions.first else { return "没有折叠区域" }
            let f = fold.frame
            return "折叠区域 \(fold.isActive ? "已生效" : "未生效") · x \(Int(f.minX)) y \(Int(f.minY)) 宽 \(Int(f.width)) 高 \(Int(f.height))"
        }
        return "读取折叠区域需要 iOS 27.1"
    }

    private func statusBar(size: CGSize, insets: EdgeInsets, wide: Bool, fold: String) -> some View {
        VStack(alignment: .leading, spacing: 6) {
            Text("窗口 \(Int(size.width)) × \(Int(size.height)) · 尺寸类别 \(horizontalSizeClass == .regular ? "regular" : "compact") · \(wide ? "双栏" : "单栏")")
                .font(.footnote.monospacedDigit())
                .accessibilityIdentifier("probe.status")
            Text("安全区域 上 \(Int(insets.top)) 下 \(Int(insets.bottom)) 左 \(Int(insets.leading)) 右 \(Int(insets.trailing))")
                .font(.footnote.monospacedDigit())
                .foregroundStyle(.secondary)
            Text(fold)
                .font(.footnote.monospacedDigit())
                .foregroundStyle(.secondary)
                .accessibilityIdentifier("probe.fold")
            Toggle("按设备类型决定布局", isOn: $layoutByIdiom).font(.footnote)
            Toggle("展开和合上时保留滚动位置", isOn: $keepScrollPosition).font(.footnote)
        }
        .padding(.horizontal)
        .padding(.vertical, 8)
    }

    @ViewBuilder private var list: some View {
        let rows = ScrollView {
            LazyVStack(alignment: .leading, spacing: 0) {
                ForEach(notes) { note in
                    Button { selection = note.id } label: {
                        Text(note.title)
                            .frame(maxWidth: .infinity, minHeight: 44, alignment: .leading)
                            .padding(.horizontal)
                            .background(selection == note.id ? Color.accentColor.opacity(0.15) : .clear)
                            .contentShape(Rectangle())
                    }
                    .buttonStyle(.plain)
                }
            }
            .scrollTargetLayout()
        }
        if keepScrollPosition {
            rows.scrollPosition(id: $scrolledID, anchor: .top)
        } else {
            rows
        }
    }

    private var detail: some View {
        VStack(alignment: .leading, spacing: 12) {
            Text(selection.map { "笔记 \($0)" } ?? "未选择笔记").font(.title2.bold())
            Text("这是一条示例笔记。展开或合上设备后，这里的内容、列表的滚动位置和下方输入框里的文字都应该和原来一样。")
                .foregroundStyle(.secondary)
            Spacer()
        }
        .padding()
        .frame(maxWidth: .infinity, alignment: .leading)
    }

    private var composer: some View {
        TextField("写点什么", text: $draft)
            .textFieldStyle(.roundedBorder)
            .padding()
            .accessibilityIdentifier("probe.draft")
    }
}
