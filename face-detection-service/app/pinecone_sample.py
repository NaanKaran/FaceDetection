from pinecone.grpc import PineconeGRPC, GRPCClientConfig
from pinecone import ServerlessSpec
import time

# 1. Initialize client (API key can be anything)
pc = PineconeGRPC(
    api_key="pclocal",
    host="http://localhost:5080"
)

# 2. Create a dense index
index_name = "example-index"
if not pc.has_index(index_name):
    pc.create_index(
        name=index_name,
        vector_type="dense",
        dimension=2,
        metric="cosine",
        spec=ServerlessSpec(cloud="aws", region="us-east-1")
    )

# 3. Connect to the index
index_host = pc.describe_index(name=index_name).host
index = pc.Index(host=index_host, grpc_config=GRPCClientConfig(secure=False))

# 4. Upsert vectors
index.upsert(
    vectors=[
        {"id": "vec1", "values": [0.1, 0.2], "metadata": {"type": "A"}},
        {"id": "vec2", "values": [0.4, 0.2], "metadata": {"type": "B"}}
    ],
    namespace="testing"
)

time.sleep(1)  # give it a moment to process

# 5. Query the index
result = index.query(
    vector=[0.1, 0.2],
    top_k=2,
    include_values=True,
    include_metadata=True,
    namespace="testing"
)

print("Query Results:", result)




from pinecone import Pinecone, ServerlessSpec

pc = Pinecone(api_key="pcsk_47vWU3_3hVCmnAU2o6bdWajAV8zAhLsxD7qbXkYAKVURBT6a9Nw2YMZQFUYHeeij3GuaAu")

index_name = "llama-text-embed-v2-index"

index = pc.Index(index_name)

# Because your index is integrated with a hosted embedding model, you provide inputs as text 
# and Pinecone converts them to dense vectors automatically.
data = [
    {"id": "vec1", "text": "Apple is a popular fruit known for its sweetness and crisp texture."},
    {"id": "vec2", "text": "The tech company Apple is known for its innovative products like the iPhone."},
    {"id": "vec3", "text": "Many people enjoy eating apples as a healthy snack."},
    {"id": "vec4", "text": "Apple Inc. has revolutionized the tech industry with its sleek designs and user-friendly interfaces."},
    {"id": "vec5", "text": "An apple a day keeps the doctor away, as the saying goes."},
    {"id": "vec6", "text": "Apple Computer Company was founded on April 1, 1976, by Steve Jobs, Steve Wozniak, and Ronald Wayne as a partnership."}
]

index.upsert_records(
    namespace="example-namespace",
    records=data
)
# Because your index is integrated with a hosted embedding model, you provide the query as text 
# and Pinecone converts the query to a dense vector automatically.
query = "Tell me about the tech company known as Apple."

results = index.search(
    namespace="example-namespace",
    query={
        "inputs": {"text": query},
        "top_k": 2
    }
)

print(results)

