import React, { useEffect, useState } from "react";
import { FlatList } from "react-native";
import ShowMore, { PAGE } from "./ShowMore";

// A FlatList that shows 10 rows and a "Show 10 more" button. Drop-in for <FlatList data=... />.
// It goes back to the first 10 when the list changes (a different filter or search) but not when it only grows by one.
export default function PagedFlatList({ data, ListFooterComponent, pageSize = PAGE, ...rest }) {
  const list = Array.isArray(data) ? data : [];
  const [count, setCount] = useState(pageSize);
  const first = list.length ? String((list[0] && (list[0].id || list[0].key)) || "") : "";
  useEffect(() => { setCount(pageSize); }, [first, pageSize]);
  const left = Math.max(0, list.length - count);
  const Footer = ListFooterComponent;
  return (
    <FlatList
      {...rest}
      data={list.slice(0, count)}
      ListFooterComponent={
        <>
          {Footer ? (typeof Footer === "function" ? <Footer /> : Footer) : null}
          <ShowMore hasMore={left > 0} left={left} step={pageSize} onPress={() => setCount((c) => c + pageSize)} />
        </>
      }
    />
  );
}
