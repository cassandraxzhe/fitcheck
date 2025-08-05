import { ItemTile } from "./ItemTile.tsx"
// import { Item } from "../lib/utils.ts"

export default function ItemGallery(items) {
    return (
        <div>
            {items.map((item) => (
                <ItemTile title={item.name} tags={item.tags}></ItemTile>
            ))}
        </div>
    )
}