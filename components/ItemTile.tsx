
export function ItemTile( title: string, tags: Array<string> ) {
    return (
        <div 
            className="item-card"
            style={{
                border: "1px solid",
                borderRadius: "16",
                borderColor: "black"
            }}
        
        >
            <div className="item-card-image">
                <figure className="image is-4by3">
                    <img src='img.jpg' alt="Placeholder image"></img>
                </figure>
            </div>
            <div className="card-content">
                <p className="title product-title">{title}</p>

                <div className="content">
                    {tags}
                    <br></br>
                </div>
            </div>
        </div>
    )
}
